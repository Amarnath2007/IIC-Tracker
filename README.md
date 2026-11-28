# IIC Report Tracker · PSG College of Arts & Science
> **Centre for Innovation, Incubation & Entrepreneurship (CII&E)**  
> **PSG College of Arts & Science, Coimbatore**

A modern institutional web application designed for PSG College of Arts & Science to collect, validate, format, track, and analyze monthly and quarterly event reports from 100+ academic departments (Aided & Self-Financed) in accordance with the **Ministry of Education's Innovation Cell (MIC) - Institution’s Innovation Council (IIC 9.0)**, **NISP (National Innovation and Start-up Policy)**, and **NIRF Innovation Ranking** frameworks.

---

## 📑 Table of Contents
1. [Overview & Upgraded Technology Stack](#1-overview--upgraded-technology-stack)
2. [Application Structure](#2-application-structure)
3. [Preserved Backend & Integrations](#3-preserved-backend--integrations)
4. [Design System & Branding](#4-design-system--branding)
5. [Environment Variables & Security Configuration](#5-environment-variables--security-configuration)
6. [Gemini AI & Google Drive Integration](#6-gemini-ai--google-drive-integration)
7. [Local Development & Testing](#7-local-development--testing)
8. [Hostinger Deployment Guide](#8-hostinger-deployment-guide)

---

## 1. Overview & Upgraded Technology Stack

The frontend has been completely modernised using an institutional SaaS architecture while preserving all existing database structures, Google Drive integrations, and backend stored procedures.

| Technology | Purpose |
|---|---|
| **React 18** | High-performance component-based frontend framework |
| **TypeScript** | Strict compile-time type safety across all database models and forms |
| **Vite** | Lightning-fast build tool and development server |
| **Tailwind CSS** | Custom institutional design system with the PSGCAS palette |
| **Lucide React** | Consistent, modern icon system |
| **Recharts** | Interactive SVG charts for monthly and quarterly activity distributions |
| **React Router v6** | Client-side routing with clean URL support (`/submit`, `/coordinator`) |
| **JSZip** | Client-side Word (.docx) document formatting and logo injection agent |
| **SheetJS (xlsx) & jsPDF** | High-fidelity Excel (.xlsx) and PDF (.pdf) export generation |
| **Supabase Client** | Realtime subscriptions, PostgreSQL connectivity, and cloud storage |

---

## 2. Application Structure

The platform provides two completely separate user experiences:

### A. Department Submission Portal (`/submit`)
Exclusively for department faculty members to submit their monthly innovation and entrepreneurship event reports.
* **Branding**: PSGCAS emblem in dedicated white container, CII&E header, and IIC 9.0 identification.
* **Template Downloads**: Immediate download cards for the official Word report format (`.docx`) and Event promotional poster.
* **Section 1: Department & Faculty Details**:
  * Stream selector (`Aided` vs `SF`).
  * Instant department search with automatic population of faculty coordinator, mobile number, and college email.
* **Section 2: Activity Information**:
  * Quarter selector (`Quarter 1` through `Quarter 4`).
  * Activity Month with deadline window indicators (open until the 10th of the following month).
  * Official IIC 9.0 Calendar activities and national celebration days.
  * Report Title with guidance on relevant innovation/IPR keywords.
* **Section 3: Upload Report**:
  * Drag-and-drop Word file upload (`.docx` only, maximum 5 MB).
  * In-browser AI Document Formatting Agent: automatically standardizes typography (Times New Roman, 16/14 pt headings, 12 pt justified body) and injects official college & IIC logos if missing.
* **Section 4: Queries & Difficulties**:
  * Allows faculty to describe questions or reasons for delay. Can be submitted standalone if unable to attach a document.
* **Correction Workflow (`/submit?fix=<id>&t=<token>`)**:
  * Dedicated resubmission screen for reports returned with coordinator remarks, automatically replacing the document and resetting verification status.
* **Department History**:
  * Displays real-time history of previous submissions and verification statuses for the selected department.

### B. Coordinator Portal (`/coordinator`)
Protected administrative suite for the CII&E Innovation Council team.
* **Secure Authentication**: Protected via Supabase Authentication and `is_admin()` RPC authorization check.
* **Collapsible Left Sidebar**: Compact top navigation and structured sidebar with the 6 core sections:
  1. **Dashboard**: Filter by Academic Year, Month, Quarter, Stream, and Verification Basis. KPI cards for monthly, quarterly, annual totals, and active departments. Interactive Recharts monthly and quarterly bar charts. Top performers and departments needing attention. Full department ranking table.
  2. **All Reports**: Comprehensive reports registry with search, multi-criteria filtering, read/unread tracking dots, inline verification status toggling, coordinator remarks editor, Gemini AI audit chip inspection modal, and file download / "Open in Drive" links.
  3. **Summary**: Department-wise submitted activity matrix (Q1–Q4) with grand totals, plus a 23-theme IIC activity classification breakdown. Includes single-click Excel and PDF export.
  4. **Queries**: Registry of faculty inquiries with status filters (Open, In Progress, Resolved) and inline reply editor.
  5. **Departments & Faculty**: Directory of all academic departments, search, Add Department dialog, Bulk CSV import, and inline contact editor.
  6. **Emails**: Google Apps Script webhook integration, webhook secret token, test email dispatch, armed monthly reminder broadcast, and live email audit log.

---

## 3. Preserved Backend & Integrations

The existing backend architecture remains 100% operational and unmodified:
1. **Database**: Supabase PostgreSQL database hosting tables:
   * `departments`: Master roster of academic departments and faculty coordinators.
   * `reports`: Event reports metadata, statuses, reviewer remarks, edit tokens, and AI check results.
   * `queries`: Faculty difficulties and coordinator responses.
   * `compliance`: NISP and NIRF Innovation ranking targets.
2. **Storage**: Supabase Storage bucket `iic-reports` with path `<report_id>/<safe_filename>`.
3. **Google Drive**: Background synchronization by Google Apps Script moves files to the coordinator's Google Drive and stores `drive_id` and `drive_url`.
4. **Google Apps Script**: Handles email dispatch (acknowledgements, verification notifications, monthly reminders) and server-side Gemini AI reviews.

---

## 4. Design System & Branding

The application uses an institutional SaaS aesthetic:
* **Primary Navy**: `#173B65`
* **Primary Blue**: `#2563EB`
* **Background**: `#F5F7FB`
* **Card Background**: `#FFFFFF`
* **Text Primary**: `#172033`
* **Text Muted**: `#64748B`
* **Borders**: `#E2E8F0`
* **Success**: `#16A34A`
* **Warning**: `#D97706`
* **Danger**: `#DC2626`
* **Typography**: Inter
* **College Emblem**: `public/psgcas.png` displayed in a dedicated white card container with subtle border to ensure visual contrast.

---

## 5. Environment Variables & Security Configuration

Create a `.env` file in the root directory (based on `.env.example`):

```bash
# Supabase Backend Configuration (Public Client Credentials)
VITE_SUPABASE_URL=https://cjepzeuayihmrjgbhizo.supabase.co
VITE_SUPABASE_ANON_KEY=your_supabase_anon_public_key
VITE_STORAGE_BUCKET=iic-reports

# Offline Frontend Test Mode (true = mock data & bypass Supabase; false = live Supabase)
VITE_TEST_MODE=false

# Google Gemini API Key for Server-side Automation (Google Apps Script Property)
GEMINI_API_KEY=YOUR_GEMINI_API_KEY_HERE
```

### 🔒 Security Guidelines:
* **Never commit `.env` to version control**: `.env` is listed in `.gitignore`.
* **Client-side vs Server-side**: In Vite, only variables prefixed with `VITE_` are bundled into frontend code.
* **Gemini API Key Security**: `GEMINI_API_KEY` is deliberately **not** prefixed with `VITE_`. Gemini AI evaluation runs entirely server-side inside Google Apps Script to protect your API key from being exposed in public browser JavaScript.

---

## 6. Gemini AI & Google Drive Integration

The Gemini AI document reviewer is triggered by the Google Apps Script webhook:
1. **Obtain API Key**: Generate a free Gemini API key from [Google AI Studio](https://aistudio.google.com/).
2. **Configure in Apps Script**:
   * Open your Google Apps Script project attached to the coordinator Google Drive.
   * Navigate to **Project Settings** (gear icon) -> **Script Properties**.
   * Add a property with name: `AI_API_KEY` and value: `your_gemini_api_key`.
   * Set `AI_MODEL`: `gemini-1.5-flash` or `gemini-2.0-flash`.
3. **Execution**: Every 5 minutes, the script reviews newly uploaded reports, checks for geotagged photos, evaluates topic relevance, counts words/images, and stores the audit result into `ai_score`, `ai_decision`, and `ai_review` in Supabase.

---

## 7. Local Development & Testing

1. **Install Dependencies**:
   ```bash
   npm install
   ```

2. **Start Development Server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

3. **Offline Frontend Test Mode**:
   Set `VITE_TEST_MODE=true` in `.env` to explore all coordinator tabs, dashboard metrics, Excel/PDF exports, and submission flows with pre-loaded sample data without touching production database records.

---

## 8. Hostinger Deployment Guide

1. **Build Production Assets**:
   ```bash
   npm run build
   ```
   This generates the production bundle inside `dist/`.

2. **Upload to Hostinger**:
   * Open Hostinger File Manager or connect via SFTP.
   * Navigate to your website's root directory (`public_html/`).
   * Upload all files from `dist/` directly into `public_html/`.
   * Ensure `public_html/.htaccess` is present (it is automatically copied from `public/.htaccess` during build).

3. **Routing Verification**:
   The provided `.htaccess` file configures Apache rewrite rules so that direct navigation to:
   * `https://yourdomain.com/submit`
   * `https://yourdomain.com/coordinator`
   * `https://yourdomain.com/submit?fix=<id>&t=<token>`
   all route smoothly to `index.html` without 404 errors.
