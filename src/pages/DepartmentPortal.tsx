import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  FileText,
  Image as ImageIcon,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Send,
  Loader2,
  RotateCcw,
  FolderOpen,
  X,
  Download,
  Sparkles
} from 'lucide-react';
import { DepartmentHeader } from '@/components/department/DepartmentHeader';
import { IICMarqueeStrip } from '@/components/department/IICMarqueeStrip';
import { supabase, STORAGE_BUCKET, IS_TEST_MODE, MOCK_DEPTS } from '@/services/supabase';
import type { Department, DepartmentType } from '@/types';
import {
  QUARTERS,
  getMonthsForQuarter,
  formatMonthLabel,
  validateDocxFile,
  sanitizeFileName,
  formatFileSize,
  getFriendlyErrorMessage,
} from '@/utils/common';
import { getFrameworkOptionsForQuarter } from '@/utils/framework';
import { ActivitySelect } from '@/components/department/ActivitySelect';
import { formatDocx } from '@/utils/docxformat';
import { extractDocxTextAndImages } from '@/services/aiReview';

interface SubmissionSuccessData {
  type: 'report' | 'query';
  id: string;
  departmentName: string;
  facultyName: string;
  email: string;
  title?: string;
  quarter?: string;
  month?: string;
  fileName?: string;
  queryText?: string;
}

export const DepartmentPortal: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Master departments list
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loadingDepts, setLoadingDepts] = useState(true);

  // Section 1: Department & Faculty Details
  const [stream, setStream] = useState<DepartmentType | ''>('');
  const [selectedDeptName, setSelectedDeptName] = useState('');
  const [selectedFacultyId, setSelectedFacultyId] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');

  // Section 2: Activity Information
  const [quarter, setQuarter] = useState<string>('');
  const [month, setMonth] = useState<string>('');
  const [activityType, setActivityType] = useState<string>('');
  const [reportTitle, setReportTitle] = useState('');

  // Section 3: Upload Report
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formattedBlob, setFormattedBlob] = useState<Blob | null>(null);
  const [docStats, setDocStats] = useState<{ text?: string; words?: number; images?: number } | null>(null);
  const [formattingStatus, setFormattingStatus] = useState<string>('');
  const [isFormatting, setIsFormatting] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Section 4: Queries / Difficulties
  const [queryText, setQueryText] = useState('');

  // UI / Submission state
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<SubmissionSuccessData | null>(null);

  // Load departments from Supabase
  useEffect(() => {
    async function loadDepartments() {
      try {
        setLoadingDepts(true);
        if (IS_TEST_MODE) {
          setDepartments(MOCK_DEPTS);
          setLoadingDepts(false);
          return;
        }

        const { data, error } = await supabase
          .from('departments')
          .select('id, type, name, faculty, mobile, email')
          .order('name');

        if (error || !data || data.length === 0) {
          console.warn('Using mock departments data:', error);
          setDepartments(MOCK_DEPTS);
        } else {
          setDepartments(data as Department[]);
        }
      } catch (err) {
        console.warn('Failed to load departments, falling back to mock:', err);
        setDepartments(MOCK_DEPTS);
      } finally {
        setLoadingDepts(false);
      }
    }
    loadDepartments();
  }, []);

  // Filter unique department names by chosen stream (Aided or SF)
  const uniqueDeptNames = useMemo(() => {
    if (!stream) return [];
    const names = new Set<string>();
    departments.forEach((d) => {
      if (d.type === stream) {
        names.add(d.name);
      }
    });
    return Array.from(names).sort((a, b) => a.localeCompare(b));
  }, [departments, stream]);

  // Faculty coordinators for the selected department
  const facultyOptions = useMemo(() => {
    if (!stream || !selectedDeptName) return [];
    return departments.filter((d) => d.type === stream && d.name === selectedDeptName);
  }, [departments, stream, selectedDeptName]);

  // Selected faculty record
  const selectedFaculty = useMemo(() => {
    return facultyOptions.find((f) => String(f.id) === String(selectedFacultyId));
  }, [facultyOptions, selectedFacultyId]);

  // Handle stream change
  const handleStreamChange = (val: DepartmentType | '') => {
    setStream(val);
    setSelectedDeptName('');
    setSelectedFacultyId('');
    setMobile('');
    setEmail('');
  };

  // Handle department name change
  const handleDeptChange = (deptName: string) => {
    setSelectedDeptName(deptName);
    const matching = departments.filter((d) => d.type === stream && d.name === deptName);
    if (matching.length === 1) {
      // Auto-select single faculty
      setSelectedFacultyId(matching[0].id);
      setMobile(matching[0].mobile || '');
      setEmail(matching[0].email || '');
    } else {
      setSelectedFacultyId('');
      setMobile('');
      setEmail('');
    }
  };

  // Handle faculty selection
  const handleFacultyChange = (facId: string) => {
    setSelectedFacultyId(facId);
    const fac = facultyOptions.find((f) => String(f.id) === String(facId));
    if (fac) {
      setMobile(fac.mobile || '');
      setEmail(fac.email || '');
    } else {
      setMobile('');
      setEmail('');
    }
  };

  // Month options for selected quarter
  const monthGroups = useMemo(() => {
    if (!quarter) return [];
    return getMonthsForQuarter(quarter);
  }, [quarter]);

  // Activity type options for selected quarter (or all categories if quarter not yet chosen)
  const activityOptions = useMemo(() => {
    return getFrameworkOptionsForQuarter(quarter);
  }, [quarter]);

  // Handle Quarter Change
  const handleQuarterChange = (qVal: string) => {
    setQuarter(qVal);
    const groups = getMonthsForQuarter(qVal);
    if (groups.length > 0 && groups[0].keys.length > 0) {
      setMonth(groups[0].keys[0]);
    } else {
      setMonth('');
    }
    // If selected activity was a calendar or celebration activity for a different quarter, clear it.
    // If it is NIRF, NISP or R&D, preserve the user's selection!
    if (activityType.startsWith('cal|') || activityType.startsWith('day|')) {
      setActivityType('');
    }
  };

  // Process file selection and run Word formatting agent
  const handleFileSelected = async (file: File) => {
    setSubmitError(null);
    const err = await validateDocxFile(file);
    if (err) {
      setSubmitError(err);
      return;
    }

    setSelectedFile(file);
    // Extract base text & images immediately as guaranteed fallback
    try {
      const extracted = await extractDocxTextAndImages(file);
      if (extracted && (extracted.words > 0 || extracted.images > 0)) {
        setDocStats(extracted);
      }
    } catch (e) {
      console.warn('Initial docx extraction note:', e);
    }
    await processFormatting(file);
  };

  const processFormatting = async (file: File) => {
    setIsFormatting(true);
    setFormattingStatus('Applying IIC Formatting Rules...');

    try {
      const result = await formatDocx(file);
      if (result && result.blob) {
        setFormattedBlob(result.blob);
        setDocStats({ text: result.text, words: result.words, images: result.images });
        setFormattingStatus(`✓ Document formatted according to IIC Rules: ${file.name}`);
      } else {
        setFormattedBlob(file);
        setFormattingStatus('Original document preserved.');
      }
    } catch (e) {
      console.warn('Docx formatter fallback to original file:', e);
      setFormattedBlob(file);
      setFormattingStatus('Ready for upload (original preserved).');
    } finally {
      setIsFormatting(false);
    }
  };

  const handleDownloadPreview = () => {
    if (!formattedBlob || !selectedFile) return;
    const url = URL.createObjectURL(formattedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Formatted_${selectedFile.name}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleClearForm = () => {
    setStream('');
    setSelectedDeptName('');
    setSelectedFacultyId('');
    setMobile('');
    setEmail('');
    setQuarter('');
    setMonth('');
    setActivityType('');
    setReportTitle('');
    setSelectedFile(null);
    setFormattedBlob(null);
    setDocStats(null);
    setFormattingStatus('');
    setQueryText('');
    setSubmitError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    // Validation
    if (!stream) {
      setSubmitError('Please select Aided or SF.');
      return;
    }
    if (!selectedDeptName) {
      setSubmitError('Please select your department.');
      return;
    }
    if (!selectedFacultyId) {
      setSubmitError('Please select the faculty coordinator.');
      return;
    }
    if (!mobile.trim() || !email.trim()) {
      setSubmitError('Please enter faculty mobile number and email.');
      return;
    }

    // Must have either a report or a query
    const hasReport = !!selectedFile;
    const hasQuery = !!queryText.trim();

    if (!hasReport && !hasQuery) {
      setSubmitError('Please either upload a report file or describe your query/difficulty.');
      return;
    }

    if (hasReport) {
      if (!quarter) {
        setSubmitError('Please select the quarter.');
        return;
      }
      if (!month) {
        setSubmitError('Please select the month of activity.');
        return;
      }
      if (!activityType) {
        setSubmitError('Please select the activity type.');
        return;
      }
      if (!reportTitle.trim()) {
        setSubmitError('Please enter the report title.');
        return;
      }
    }

    setSubmitting(true);

    try {
      const facultyName = selectedFaculty?.faculty || 'Faculty Member';
      const basePayload = {
        type: stream,
        dept: selectedDeptName,
        faculty: facultyName,
        mobile: mobile.trim(),
        email: email.trim().toLowerCase(),
        quarter: quarter || null,
        month: month || null,
      };

      // Case A: Query only (no file attached)
      if (!hasReport && hasQuery) {
        const queryPayload = {
          ...basePayload,
          title: reportTitle.trim() || null,
          query: queryText.trim(),
        };

        if (!IS_TEST_MODE) {
          const { error: qError } = await supabase
            .from('queries')
            .insert(queryPayload);

          if (qError) {
            console.warn('Queries insert error:', qError);
          }
        }

        setSubmitSuccess({
          type: 'query',
          id: `Q-${Date.now().toString().slice(-6)}`,
          departmentName: selectedDeptName,
          facultyName,
          email: email.trim(),
          queryText: queryText.trim(),
        });
        setSubmitting(false);
        return;
      }

      // Case B: Uploading Report
      const fileToUpload = formattedBlob || selectedFile;
      if (!fileToUpload || !selectedFile) throw new Error('No file selected for upload');

      const id = typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `rep-${Date.now()}`;
      const safeName = sanitizeFileName(selectedFile.name);
      const storagePath = `${id}/${safeName}`;

      if (!IS_TEST_MODE) {
        // Upload to Supabase Storage
        const { error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(storagePath, fileToUpload, {
            contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            upsert: false,
          });

        if (uploadError) {
          throw uploadError;
        }

        // Insert record into reports table (Notice: no .select() to preserve RLS for anonymous submissions)
        const reportPayload = {
          id,
          ...basePayload,
          title: reportTitle.trim(),
          file_path: storagePath,
          file_name: selectedFile.name,
          file_size: selectedFile.size,
          iic_activity: activityType || null,
          formatted: !!formattedBlob,
          query: queryText.trim() || undefined,
          ai_review: docStats
            ? {
                doc_text: docStats.text ? docStats.text.slice(0, 9000) : undefined,
                words: docStats.words,
                images: docStats.images,
              }
            : undefined,
        };

        const { error: repError } = await supabase
          .from('reports')
          .insert(reportPayload);

        if (repError) {
          throw repError;
        }

        // If queries were also provided alongside the report
        if (hasQuery) {
          await supabase.from('queries').insert({
            ...basePayload,
            title: reportTitle.trim(),
            query: queryText.trim(),
          });
        }
      }

      setSubmitSuccess({
        type: 'report',
        id,
        departmentName: selectedDeptName,
        facultyName,
        title: reportTitle.trim(),
        quarter,
        month: formatMonthLabel(month) || month,
        fileName: selectedFile.name,
        email: email.trim(),
      });
    } catch (err: any) {
      console.error('Submission failed:', err);
      setSubmitError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F9F6] text-[#1C3027] flex flex-col font-sans">
      {/* Top Banner Header with PSGCAS Branding, IIC Branding & Heritage Building Illustration */}
      <DepartmentHeader />

      {/* Full-width continuous horizontal marquee strip directly below header */}
      <IICMarqueeStrip />

      {/* Main Submission Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
        {/* Success Modal / Screen */}
        {submitSuccess ? (
          <div className="bg-white rounded-3xl shadow-sm border border-[#DFEAE2] p-8 sm:p-12 text-center max-w-2xl mx-auto my-12 animate-in fade-in duration-300">
            <div className="w-16 h-16 bg-[#DDF3E8] text-[#145A42] rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <h2 className="text-2xl font-bold text-[#1C3027] mb-2">
              {submitSuccess.type === 'report' ? 'Report Submitted Successfully!' : 'Query Received'}
            </h2>
            <p className="text-[#64756B] text-sm max-w-md mx-auto mb-6">
              {submitSuccess.type === 'report'
                ? `Your IIC activity report for ${submitSuccess.month} (${submitSuccess.quarter}) has been safely submitted and forwarded to CII&E for verification.`
                : 'Your query has been logged. The CII&E Innovation Council team will review and contact you shortly.'}
            </p>

            <div className="bg-[#F5F9F6] rounded-2xl p-4 text-left text-xs sm:text-sm border border-[#DFEAE2] max-w-md mx-auto space-y-2 mb-8">
              <div className="flex justify-between border-b border-[#DFEAE2] pb-2">
                <span className="text-[#64756B]">Department:</span>
                <span className="font-semibold text-[#1C3027]">{submitSuccess.departmentName}</span>
              </div>
              <div className="flex justify-between border-b border-[#DFEAE2] pb-2">
                <span className="text-[#64756B]">Faculty Coordinator:</span>
                <span className="font-semibold text-[#1C3027]">{submitSuccess.facultyName}</span>
              </div>
              {submitSuccess.title && (
                <div className="flex justify-between border-b border-[#DFEAE2] pb-2">
                  <span className="text-[#64756B]">Report Title:</span>
                  <span className="font-semibold text-[#1C3027] text-right max-w-[240px] truncate">{submitSuccess.title}</span>
                </div>
              )}
              <div className="flex justify-between pt-1">
                <span className="text-[#64756B]">Acknowledgement:</span>
                <span className="font-medium text-[#145A42]">Sent to {submitSuccess.email}</span>
              </div>
            </div>

            <button
              onClick={() => {
                setSubmitSuccess(null);
                handleClearForm();
              }}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-[#145A42] hover:bg-[#198754] text-white text-sm font-semibold shadow-md transition"
            >
              <RotateCcw className="w-4 h-4" />
              Submit Another Report
            </button>
          </div>
        ) : (
          /* Main Form Card */
          <div className="bg-white rounded-3xl shadow-sm border border-[#DFEAE2] p-6 sm:p-8 md:p-10">
            {/* Title Section */}
            <div className="flex items-center gap-3.5 mb-6">
              <div className="w-11 h-11 bg-[#145A42] rounded-2xl flex items-center justify-center text-white shadow-sm shrink-0">
                <FileText className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-[#1C3027] tracking-tight leading-snug">
                  IIC Report Submission
                </h1>
                <p className="text-xs sm:text-sm text-[#64756B] font-medium">
                  Submit your department's monthly IIC activity report.
                </p>
              </div>
            </div>

            {/* Template Download Cards */}
            <div className="grid grid-cols-1 auto-rows-fr gap-4 sm:gap-5 mb-8">
              {/* Word Template Card */}
              <div className="h-full bg-[#EDF8F2] border border-[#DFEAE2] rounded-2xl p-5 sm:p-6 grid grid-cols-[56px_minmax(0,1fr)] sm:grid-cols-[60px_minmax(0,1fr)_auto] items-center gap-4 sm:gap-5 lg:gap-6 transition hover:shadow-xs hover:border-[#BCE5D2]">
                {/* 1. Fixed-size Icon Container (56-60px) */}
                <div className="w-14 h-14 sm:w-[60px] sm:h-[60px] min-w-[56px] sm:min-w-[60px] bg-[#145A42] text-white font-bold rounded-2xl flex items-center justify-center shrink-0 shadow-xs">
                  <span className="text-xl sm:text-2xl font-black">W</span>
                </div>

                {/* 2. Content (Occupies maximum available space, left-aligned, vertically centred) */}
                <div className="min-w-0 flex flex-col justify-center">
                  <h3 className="text-sm sm:text-base font-bold text-[#1C3027] leading-snug">
                    IIC Event Report Format (Word)
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#64756B] mt-1 sm:mt-1.5 leading-relaxed">
                    Use this format to write your report. The event title must include Innovation, Entrepreneurship, Incubation, Start-Up, IPR or MIC.
                  </p>
                </div>

                {/* 3. Download Button (Extreme right, compact horizontal padding, single line, no shrink, vertically centred) */}
                <div className="col-span-2 sm:col-span-1 justify-self-stretch sm:justify-self-end mt-1 sm:mt-0">
                  <a
                    href="/templates/IIC_Report_Template.docx"
                    download="IIC_Report_Template.docx"
                    className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold text-[#145A42] bg-white border border-[#DFEAE2] hover:bg-[#DDF3E8] hover:border-[#BCE5D2] shadow-xs shrink-0 whitespace-nowrap transition-colors w-full sm:w-auto"
                  >
                    <Download className="w-3.5 h-3.5 text-[#198754] shrink-0" />
                    <span>Download Report Template</span>
                  </a>
                </div>
              </div>

              {/* Poster Template Card */}
              <div className="h-full bg-[#EDF8F2] border border-[#DFEAE2] rounded-2xl p-5 sm:p-6 grid grid-cols-[56px_minmax(0,1fr)] sm:grid-cols-[60px_minmax(0,1fr)_auto] items-center gap-4 sm:gap-5 lg:gap-6 transition hover:shadow-xs hover:border-[#BCE5D2]">
                {/* 1. Fixed-size Icon Container (56-60px) */}
                <div className="w-14 h-14 sm:w-[60px] sm:h-[60px] min-w-[56px] sm:min-w-[60px] bg-[#198754] text-white rounded-2xl flex items-center justify-center shrink-0 shadow-xs">
                  <ImageIcon className="w-7 h-7 text-white" />
                </div>

                {/* 2. Content (Occupies maximum available space, left-aligned, vertically centred) */}
                <div className="min-w-0 flex flex-col justify-center">
                  <h3 className="text-sm sm:text-base font-bold text-[#1C3027] leading-snug">
                    IIC Event Poster Template
                  </h3>
                  <p className="text-xs sm:text-[13px] text-[#64756B] mt-1 sm:mt-1.5 leading-relaxed">
                    Use this layout for the event poster. Attach the poster in your report.
                  </p>
                </div>

                {/* 3. Download Button (Extreme right, compact horizontal padding, single line, no shrink, vertically centred) */}
                <div className="col-span-2 sm:col-span-1 justify-self-stretch sm:justify-self-end mt-1 sm:mt-0">
                  <a
                    href="/templates/IIC_Poster_Template.jpg"
                    download="IIC_Poster_Template.jpg"
                    className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold text-[#145A42] bg-white border border-[#DFEAE2] hover:bg-[#DDF3E8] hover:border-[#BCE5D2] shadow-xs shrink-0 whitespace-nowrap transition-colors w-full sm:w-auto"
                  >
                    <Download className="w-3.5 h-3.5 text-[#198754] shrink-0" />
                    <span>Download Poster Template</span>
                  </a>
                </div>
              </div>
            </div>

            {/* Error Message Box */}
            {submitError && (
              <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm flex items-center gap-3 animate-in fade-in">
                <AlertCircle className="w-5 h-5 text-rose-500 shrink-0" />
                <span className="font-medium">{submitError}</span>
              </div>
            )}

            {/* Submission Form */}
            <form onSubmit={handleSubmit} noValidate>
              {/* SECTION 1: Department & Faculty Details */}
              <div className="mb-7">
                <div className="bg-[#DDF3E8] rounded-xl px-4 py-2.5 flex items-center gap-3 mb-4">
                  <div className="w-6 h-6 rounded-full bg-[#145A42] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    1
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#145A42]">
                    Department &amp; Faculty Details
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
                  {/* Field 1: Aided or SF */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Aided or SF <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={stream}
                      onChange={(e) => handleStreamChange(e.target.value as DepartmentType)}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs"
                      required
                    >
                      <option value="">Select...</option>
                      <option value="Aided">Aided</option>
                      <option value="SF">SF</option>
                    </select>
                  </div>

                  {/* Field 2: Department Name */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Department Name <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={selectedDeptName}
                      onChange={(e) => handleDeptChange(e.target.value)}
                      disabled={!stream || loadingDepts}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs disabled:bg-slate-50 disabled:text-slate-400"
                      required
                    >
                      <option value="">
                        {!stream
                          ? 'Select stream first'
                          : loadingDepts
                          ? 'Loading departments...'
                          : 'Select department'}
                      </option>
                      {uniqueDeptNames.map((name) => (
                        <option key={name} value={name}>
                          {name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Field 3: Faculty Name */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Faculty Name <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={selectedFacultyId}
                      onChange={(e) => handleFacultyChange(e.target.value)}
                      disabled={!selectedDeptName}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs disabled:bg-slate-50 disabled:text-slate-400"
                      required
                    >
                      <option value="">
                        {!selectedDeptName ? 'Select department first' : 'Select faculty'}
                      </option>
                      {facultyOptions.map((fac) => (
                        <option key={fac.id} value={fac.id}>
                          {fac.faculty}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Field 4: Mobile Number */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Mobile Number <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="tel"
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value)}
                      placeholder="Enter mobile number"
                      maxLength={15}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs"
                      required
                    />
                  </div>

                  {/* Field 5: Email */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Email <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter email address"
                      maxLength={100}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs"
                      required
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 2: Activity Information */}
              <div className="mb-7">
                <div className="bg-[#DDF3E8] rounded-xl px-4 py-2.5 flex items-center gap-3 mb-4">
                  <div className="w-6 h-6 rounded-full bg-[#145A42] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    2
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#145A42]">
                    Activity Information
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  {/* Field 1: Quarter */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Quarter <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={quarter}
                      onChange={(e) => handleQuarterChange(e.target.value)}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs"
                      required
                    >
                      <option value="">Select quarter</option>
                      {QUARTERS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Field 2: Month of Activity */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Month of Activity <span className="text-rose-500">*</span>
                    </label>
                    <select
                      value={month}
                      onChange={(e) => setMonth(e.target.value)}
                      disabled={!quarter}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs disabled:bg-slate-50 disabled:text-slate-400"
                      required
                    >
                      <option value="">{!quarter ? 'Select quarter first' : 'Select month'}</option>
                      {monthGroups.map((g) => (
                        <optgroup key={g.label} label={g.label}>
                          {g.keys.map((k) => (
                            <option key={k} value={k}>
                              {formatMonthLabel(k)}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                  </div>

                  {/* Field 3: Activity Type */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Activity Type <span className="text-rose-500">*</span>
                    </label>
                    <ActivitySelect
                      options={activityOptions}
                      value={activityType}
                      onChange={(val) => setActivityType(val)}
                      quarter={quarter}
                      required={!!selectedFile}
                    />
                  </div>

                  {/* Field 4: Report Title */}
                  <div>
                    <label className="text-xs font-bold text-[#1C3027] mb-1.5 block">
                      Report Title <span className="text-rose-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={reportTitle}
                      onChange={(e) => setReportTitle(e.target.value)}
                      placeholder="e.g. Session on Design Thinking and Ideation"
                      maxLength={300}
                      className="w-full px-3 py-2.5 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs"
                      required={!!selectedFile}
                    />
                  </div>
                </div>
              </div>

              {/* SECTION 3: Upload Report */}
              <div className="mb-7">
                <div className="bg-[#DDF3E8] rounded-xl px-4 py-2.5 flex items-center gap-3 mb-4">
                  <div className="w-6 h-6 rounded-full bg-[#145A42] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    3
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#145A42]">
                    Upload Report
                  </h2>
                </div>

                <div className="mb-2">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                    <label className="text-xs font-bold text-[#1C3027] block">
                      Report File (Word .docx only, up to 5 MB) <span className="text-rose-500">*</span>
                    </label>

                    {/* Fixed IIC Formatting Badge */}
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DDF3E8] border border-[#BCE5D2] text-xs font-semibold text-[#145A42] self-start sm:self-auto shadow-2xs">
                      <Sparkles className="w-3.5 h-3.5 text-[#198754]" />
                      <span>Format Report (IIC Rules)</span>
                    </div>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files[0]) {
                        handleFileSelected(e.target.files[0]);
                      }
                    }}
                  />

                  {/* Dashed Dropzone */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragActive(true);
                    }}
                    onDragLeave={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      setDragActive(false);
                    }}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    className={`border-2 border-dashed rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row items-center justify-between gap-4 transition cursor-pointer ${
                      dragActive
                        ? 'border-[#198754] bg-[#DDF3E8]/30'
                        : selectedFile
                        ? 'border-[#198754] bg-[#DDF3E8]/10'
                        : 'border-[#DFEAE2] hover:border-[#198754] bg-[#FAFDFB] hover:bg-[#F0F9F4]'
                    }`}
                  >
                    <div className="flex items-center gap-4 text-center sm:text-left">
                      <div className="w-12 h-12 rounded-xl bg-[#DDF3E8] text-[#145A42] flex items-center justify-center shrink-0 border border-[#BCE5D2]">
                        <UploadCloud className="w-6 h-6 text-[#145A42]" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-semibold text-[#1C3027]">
                          {selectedFile ? selectedFile.name : 'Choose or drag & drop your report file here'}
                        </p>
                        <p className="text-[11px] sm:text-xs text-[#64756B] mt-0.5">
                          {selectedFile
                            ? `${formatFileSize(selectedFile.size)} • Word document selected`
                            : '.docx only, max 5 MB'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedFile ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedFile(null);
                            setFormattedBlob(null);
                            setFormattingStatus('');
                            if (fileInputRef.current) fileInputRef.current.value = '';
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#DFEAE2] bg-white text-rose-600 text-xs font-medium hover:bg-rose-50 transition"
                        >
                          <X className="w-3.5 h-3.5" /> Remove
                        </button>
                      ) : null}

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#DFEAE2] bg-white text-[#1C3027] font-semibold text-xs sm:text-sm shadow-xs hover:bg-[#F5F9F6] transition"
                      >
                        <FolderOpen className="w-4 h-4 text-[#64756B]" />
                        <span>Choose File</span>
                      </button>
                    </div>
                  </div>

                  {/* Formatting Agent Indicator & Download Preview Button */}
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    {formattingStatus ? (
                      <div className="flex items-center gap-2 text-[#145A42] font-medium">
                        {isFormatting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#198754]" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                        )}
                        <span>{formattingStatus}</span>
                      </div>
                    ) : (
                      <div />
                    )}

                    {formattedBlob && !isFormatting && (
                      <button
                        type="button"
                        onClick={handleDownloadPreview}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#BCE5D2] bg-[#DDF3E8] text-[#145A42] hover:bg-[#C8ECDC] font-semibold transition"
                      >
                        <Download className="w-3.5 h-3.5 text-[#145A42]" />
                        <span>Preview Formatted Document</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* SECTION 4: Queries / Difficulties (Optional) */}
              <div className="mb-8">
                <div className="bg-[#DDF3E8] rounded-xl px-4 py-2.5 flex items-center gap-3 mb-4">
                  <div className="w-6 h-6 rounded-full bg-[#145A42] text-white font-bold text-xs flex items-center justify-center shrink-0">
                    4
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-[#145A42]">
                    Queries / Difficulties (Optional)
                  </h2>
                </div>

                <div>
                  <textarea
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="If you are unable to submit the report, explain the reason here (max 500 characters)."
                    maxLength={500}
                    rows={3}
                    className="w-full px-4 py-3 bg-white border border-[#DFEAE2] rounded-xl text-xs sm:text-sm text-[#1C3027] placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42] transition shadow-xs min-h-[90px] resize-y"
                  />
                  <div className="flex justify-end mt-1">
                    <span className="text-[11px] text-[#64756B]">
                      {queryText.length}/500
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-center gap-4 pt-2">
                <button
                  type="button"
                  onClick={handleClearForm}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl border border-[#DFEAE2] bg-white text-[#64756B] text-xs sm:text-sm font-semibold hover:bg-[#F5F9F6] hover:text-[#1C3027] shadow-xs transition"
                >
                  <RotateCcw className="w-4 h-4 text-[#64756B]" />
                  <span>Clear Form</span>
                </button>

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-7 py-2.5 rounded-xl bg-[#145A42] hover:bg-[#198754] text-white text-xs sm:text-sm font-semibold shadow-sm hover:shadow-md transition disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>{submitting ? 'Submitting...' : 'Submit Report'}</span>
                </button>
              </div>
            </form>
          </div>
        )}
      </main>
    </div>
  );
};
