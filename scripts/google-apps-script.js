/**
 * ==============================================================================
 * IIC Report Tracker — Google Apps Script Complete Sync & AI Audit Engine
 * ==============================================================================
 * 
 * Functions:
 * 1. moveFilesToDrive()     - Moves files from Supabase Storage to Google Drive
 *                             and triggers Gemini AI document audit.
 * 2. runPendingAiReviews()  - Runs Gemini AI audit on any reports already in Drive
 *                             that haven't been reviewed yet.
 * 
 * Schedule: Set a Time-driven trigger to run moveFilesToDrive() every 5 minutes.
 */

// ==============================================================================
// CONFIGURATION
// ==============================================================================
const SUPABASE_URL = "https://ajbagnodeibfzukqmyek.supabase.co";
const SUPABASE_SERVICE_KEY = "YOUR_SUPABASE_SERVICE_ROLE_KEY"; // Found in Supabase Settings > API > service_role (secret)
const STORAGE_BUCKET = "iic-reports";
const ROOT_DRIVE_FOLDER_NAME = "IIC Reports";

// Gemini API Key (Configure in Project Settings > Script Properties > AI_API_KEY)
const GEMINI_API_KEY = PropertiesService.getScriptProperties().getProperty("AI_API_KEY") || "";
const GEMINI_MODEL = "gemini-3.5-flash-lite"; // Ultra-fast institutional reviewer (or gemini-flash-latest)

/**
 * Main Trigger Function: Run every 5 minutes
 */
function moveFilesToDrive() {
  Logger.log("Starting moveFilesToDrive sync job...");

  // 1. Fetch pending reports where drive_id IS NULL and file_path IS NOT NULL
  const endpoint = `${SUPABASE_URL}/rest/v1/reports?drive_id=is.null&file_path=not.is.null&select=id,dept,type,faculty,quarter,month,title,iic_activity,file_path,file_name`;
  
  const headers = {
    "apikey": SUPABASE_SERVICE_KEY,
    "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}`,
    "Content-Type": "application/json"
  };

  const response = UrlFetchApp.fetch(endpoint, {
    method: "GET",
    headers: headers,
    muteHttpExceptions: true
  });

  if (response.getResponseCode() !== 200) {
    Logger.log("Failed to fetch pending reports: " + response.getContentText());
    return;
  }

  const reports = JSON.parse(response.getContentText());
  Logger.log(`Found ${reports.length} report(s) to transfer to Google Drive.`);

  if (!reports || reports.length === 0) {
    // Also check if any reports in Drive need AI review
    runPendingAiReviews();
    return;
  }

  // Get or create root IIC folder in Google Drive
  const rootFolder = getOrCreateFolder(DriveApp.getRootFolder(), ROOT_DRIVE_FOLDER_NAME);

  for (const report of reports) {
    try {
      Logger.log(`Processing report ${report.id} (${report.dept} - ${report.title})...`);

      // 2. Download file binary from Supabase Storage
      const downloadUrl = `${SUPABASE_URL}/storage/v1/object/authenticated/${STORAGE_BUCKET}/${report.file_path}`;
      const fileResponse = UrlFetchApp.fetch(downloadUrl, {
        method: "GET",
        headers: headers,
        muteHttpExceptions: true
      });

      if (fileResponse.getResponseCode() !== 200) {
        Logger.log(`Could not download file for report ${report.id}: HTTP ${fileResponse.getResponseCode()}`);
        continue;
      }

      const fileBlob = fileResponse.getBlob();
      
      // Standardize file name: "[Stream] Department Name - Report Title.docx"
      const cleanDept = (report.dept || 'Department').replace(/[\\/:*?"<>|]/g, '_').trim();
      const cleanTitle = (report.title || 'Activity Report').replace(/[\\/:*?"<>|]/g, '_').trim();
      const streamTag = report.type ? `[${report.type}] ` : '';
      const standardizedName = `${streamTag}${cleanDept} - ${cleanTitle}.docx`;

      fileBlob.setName(standardizedName);
      fileBlob.setContentType("application/vnd.openxmlformats-officedocument.wordprocessingml.document");

      // 3. Determine Academic Year & Nested Folder Structure
      const yearFolder = getOrCreateFolder(rootFolder, getAcademicYear(report.month));
      const quarterFolder = getOrCreateFolder(yearFolder, report.quarter || "Quarter 1");
      const monthFolder = getOrCreateFolder(quarterFolder, formatMonthFolder(report.month));

      // 4. Save file to Google Drive
      const driveFile = monthFolder.createFile(fileBlob);
      driveFile.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

      const driveId = driveFile.getId();
      const driveUrl = driveFile.getUrl();
      Logger.log(`Uploaded to Drive: ID=${driveId}, URL=${driveUrl}`);

      // 5. Run automated Gemini AI document audit
      const docData = extractDocxContent(fileBlob);
      let aiAuditResult = null;
      if (docData && getGeminiKey()) {
        aiAuditResult = auditReportWithGemini(report, docData);
      }

      // 6. Update Supabase Database record with drive_id, drive_url, and AI Audit results
      const updateEndpoint = `${SUPABASE_URL}/rest/v1/reports?id=eq.${report.id}`;
      const updatePayload = {
        drive_id: driveId,
        drive_url: driveUrl
      };

      if (aiAuditResult) {
        updatePayload.ai_score = aiAuditResult.score;
        updatePayload.ai_decision = aiAuditResult.decision;
        updatePayload.ai_checked_at = new Date().toISOString();
        updatePayload.ai_attempts = 1;
        updatePayload.ai_review = {
          summary: aiAuditResult.summary,
          beneficiaries: aiAuditResult.beneficiaries,
          words: docData.words,
          images: docData.images,
          relevance: aiAuditResult.relevance,
          checks: aiAuditResult.checks
        };
      }

      const updateResponse = UrlFetchApp.fetch(updateEndpoint, {
        method: "PATCH",
        headers: {
          ...headers,
          "Prefer": "return=minimal"
        },
        payload: JSON.stringify(updatePayload),
        muteHttpExceptions: true
      });

      if (updateResponse.getResponseCode() >= 200 && updateResponse.getResponseCode() < 300) {
        Logger.log(`Updated database record for report ${report.id}`);

        // 7. Delete file from Supabase Storage to keep free storage clean (~0 MB used)
        const deleteEndpoint = `${SUPABASE_URL}/storage/v1/object/${STORAGE_BUCKET}`;
        const deletePayload = {
          prefixes: [report.file_path]
        };

        const deleteResponse = UrlFetchApp.fetch(deleteEndpoint, {
          method: "DELETE",
          headers: headers,
          payload: JSON.stringify(deletePayload),
          muteHttpExceptions: true
        });

        if (deleteResponse.getResponseCode() === 200) {
          Logger.log(`Deleted ${report.file_path} from Supabase Storage.`);
        }
      } else {
        Logger.log(`Failed to update DB for report ${report.id}: ${updateResponse.getContentText()}`);
      }

    } catch (err) {
      Logger.log(`Error processing report ${report.id}: ${err.toString()}`);
    }
  }

  Logger.log("moveFilesToDrive sync completed.");
}

/**
 * Secondary Trigger / Standalone Function:
 * Reviews any reports that are already stored in Google Drive but still pending AI audit.
 */
function runPendingAiReviews() {
  const apiKey = getGeminiKey();
  if (!apiKey) return;

  const endpoint = `${SUPABASE_URL}/rest/v1/reports?drive_id=not.is.null&ai_checked_at=is.null&limit=5&select=id,dept,type,faculty,quarter,month,title,iic_activity,drive_id`;
  
  const headers = {
    "apikey": SUPABASE_SERVICE_KEY,
    "Authorization": `Bearer ${SUPABASE_SERVICE_KEY}`,
    "Content-Type": "application/json"
  };

  const response = UrlFetchApp.fetch(endpoint, {
    method: "GET",
    headers: headers,
    muteHttpExceptions: true
  });

  if (response.getResponseCode() !== 200) return;
  const pendingReports = JSON.parse(response.getContentText());

  if (!pendingReports || pendingReports.length === 0) return;
  Logger.log(`Found ${pendingReports.length} report(s) in Drive needing AI audit...`);

  for (const report of pendingReports) {
    try {
      const file = DriveApp.getFileById(report.drive_id);
      const docData = extractDocxContent(file.getBlob());
      if (!docData) continue;

      const aiResult = auditReportWithGemini(report, docData);
      if (!aiResult) continue;

      const updateEndpoint = `${SUPABASE_URL}/rest/v1/reports?id=eq.${report.id}`;
      const payload = {
        ai_score: aiResult.score,
        ai_decision: aiResult.decision,
        ai_checked_at: new Date().toISOString(),
        ai_attempts: 1,
        ai_review: {
          summary: aiResult.summary,
          beneficiaries: aiResult.beneficiaries,
          words: docData.words,
          images: docData.images,
          relevance: aiResult.relevance,
          checks: aiResult.checks
        }
      };

      UrlFetchApp.fetch(updateEndpoint, {
        method: "PATCH",
        headers: { ...headers, "Prefer": "return=minimal" },
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });

      Logger.log(`Successfully completed AI audit for ${report.dept} (${aiResult.score}/100)`);
    } catch (e) {
      Logger.log(`Failed AI audit for report ${report.id}: ${e.toString()}`);
    }
  }
}

// ==============================================================================
// Gemini AI & Document Analysis Helpers
// ==============================================================================

function getGeminiKey() {
  const propKey = PropertiesService.getScriptProperties().getProperty("AI_API_KEY");
  return propKey || GEMINI_API_KEY;
}

/**
 * Extracts plain text and images count from a Word .docx Blob
 */
function extractDocxContent(blob) {
  try {
    // Google Apps Script Utilities.unzip strictly requires contentType 'application/zip'
    const zipBlob = blob.copyBlob().setContentType("application/zip");
    const unzipped = Utilities.unzip(zipBlob);
    let text = "";
    let images = 0;

    for (const entry of unzipped) {
      const name = entry.getName();
      if (name.startsWith("word/media/")) {
        images++;
      } else if (name === "word/document.xml") {
        const rawXml = entry.getDataAsString();
        text = rawXml.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      }
    }

    const words = text ? text.split(/\s+/).filter(Boolean).length : 0;
    return { text: text, images: images, words: words };
  } catch (err) {
    Logger.log("Error extracting docx content: " + err.toString());
    return { text: "", images: 0, words: 0 };
  }
}

/**
 * Calls Google Gemini API to audit the report against IIC 9.0 guidelines
 */
function auditReportWithGemini(report, docData) {
  const apiKey = getGeminiKey();
  if (!apiKey) return null;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`;

  const promptText = `You are an institutional auditor for PSG College of Arts & Science reviewing an IIC (Institution's Innovation Council 9.0) event report.
Department: ${report.dept} (${report.type})
Faculty Coordinator: ${report.faculty}
Event Title: ${report.title}
Activity Category: ${report.iic_activity || report.title}
Report Word Count: ${docData.words}
Report Image Count: ${docData.images}

Extracted Report Text:
"""
${docData.text ? docData.text.slice(0, 8000) : "No textual content could be extracted from document."}
"""

Please audit this report according to IIC 9.0 guidelines:
1. Topic Relevance: Does the event cover Innovation, Incubation, Entrepreneurship, Start-ups, IPR, or Design Thinking? Score 0-100.
2. Photo Verification: Does the report include photos/geotagged images? (Detected: ${docData.images} image files). Minimum 2-3 photos required.
3. Word Count: Is there sufficient description of objectives and outcomes? (Detected: ${docData.words} words).
4. Beneficiaries: Extract or estimate number of attendees/beneficiaries (total, students, faculty, external).
5. Overall Decision: "Verified" if genuine and complete (score >= 70), otherwise "Returned for Correction".

Respond strictly with valid JSON only in this exact format:
{
  "score": 92,
  "decision": "Verified",
  "summary": "Concise 1-2 sentence executive summary of the event.",
  "beneficiaries": {
    "total": 95,
    "students": 90,
    "faculty": 5,
    "external": 0
  },
  "relevance": {
    "score": 94,
    "subject": "Innovation & Entrepreneurship",
    "off_topic": []
  },
  "checks": [
    { "id": "Relevance", "note": "Relevant to IIC innovation agenda", "pass": true, "critical": true },
    { "id": "Photos", "note": "${docData.images} photos detected in document", "pass": true, "critical": true },
    { "id": "Content", "note": "${docData.words} words meeting documentation standards", "pass": true, "critical": false }
  ]
}`;

  const payload = {
    contents: [{
      parts: [{ text: promptText }]
    }],
    generationConfig: {
      responseMimeType: "application/json",
      temperature: 0.2
    }
  };

  try {
    const res = UrlFetchApp.fetch(url, {
      method: "POST",
      contentType: "application/json",
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    if (res.getResponseCode() === 200) {
      const data = JSON.parse(res.getContentText());
      const rawJson = data.candidates[0].content.parts[0].text;
      return JSON.parse(rawJson);
    } else {
      Logger.log("Gemini API Error: " + res.getContentText());
      return null;
    }
  } catch (err) {
    Logger.log("Error invoking Gemini API: " + err.toString());
    return null;
  }
}

// ==============================================================================
// Utility Functions
// ==============================================================================

function getOrCreateFolder(parentFolder, folderName) {
  const folders = parentFolder.getFoldersByName(folderName);
  if (folders.hasNext()) {
    return folders.next();
  }
  return parentFolder.createFolder(folderName);
}

function getAcademicYear(monthKey) {
  if (!monthKey || monthKey.length < 7) {
    const now = new Date();
    return `IIC Year ${now.getFullYear()}-${String(now.getFullYear() + 1).slice(-2)}`;
  }
  const year = parseInt(monthKey.slice(0, 4), 10);
  const month = parseInt(monthKey.slice(5, 7), 10);
  const startYear = month >= 9 ? year : year - 1;
  return `IIC Year ${startYear}-${String(startYear + 1).slice(-2)}`;
}

function formatMonthFolder(monthKey) {
  if (!monthKey) return "General";
  const months = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  const parts = monthKey.split("-");
  if (parts.length === 2) {
    const idx = parseInt(parts[1], 10) - 1;
    return `${months[idx] || parts[1]} ${parts[0]}`;
  }
  return monthKey;
}
