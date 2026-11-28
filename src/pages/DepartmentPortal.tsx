import React, { useState, useEffect, useMemo, useRef } from 'react';
import { supabase, STORAGE_BUCKET, IS_TEST_MODE, MOCK_DEPTS } from '@/services/supabase';
import type { Department, DepartmentType, Report } from '@/types';
import {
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

  // Form State
  const [stream, setStream] = useState<DepartmentType | ''>('SF');
  const [selectedDeptName, setSelectedDeptName] = useState('');
  const [deptSearchQuery, setDeptSearchQuery] = useState('');
  const [deptComboOpen, setDeptComboOpen] = useState(false);
  const [selectedFacultyId, setSelectedFacultyId] = useState('');
  const [mobile, setMobile] = useState('');
  const [email, setEmail] = useState('');

  // Activity Information
  const [quarter, setQuarter] = useState<string>('Quarter 2');
  const [month, setMonth] = useState<string>('');
  const [activityType, setActivityType] = useState<string>('');
  const [reportTitle, setReportTitle] = useState('');

  // Report File & Formatting
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [formattedBlob, setFormattedBlob] = useState<Blob | null>(null);
  const [docStats, setDocStats] = useState<{ text?: string; words?: number; images?: number } | null>(null);
  const [formattingStatus, setFormattingStatus] = useState<string>('');
  const [isFormatting, setIsFormatting] = useState(false);

  // Queries / Difficulties
  const [queryText, setQueryText] = useState('');

  // Submission State
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<SubmissionSuccessData | null>(null);

  // Department submission history
  const [deptHistory, setDeptHistory] = useState<Report[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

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
          setDepartments(MOCK_DEPTS);
        } else {
          setDepartments(data as Department[]);
        }
      } catch (err) {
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

  // Filtered department list for combobox
  const filteredDepts = useMemo(() => {
    if (!deptSearchQuery.trim()) return uniqueDeptNames;
    const q = deptSearchQuery.toLowerCase();
    return uniqueDeptNames.filter((d) => d.toLowerCase().includes(q));
  }, [uniqueDeptNames, deptSearchQuery]);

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
    setDeptSearchQuery('');
    setSelectedFacultyId('');
    setMobile('');
    setEmail('');
    setDeptHistory([]);
  };

  // Handle department name selection
  const handleDeptSelect = (deptName: string) => {
    setSelectedDeptName(deptName);
    setDeptSearchQuery(deptName);
    setDeptComboOpen(false);
    const matching = departments.filter((d) => d.type === stream && d.name === deptName);
    if (matching.length === 1) {
      setSelectedFacultyId(matching[0].id);
      setMobile(matching[0].mobile || '');
      setEmail(matching[0].email || '');
    } else {
      setSelectedFacultyId('');
      setMobile('');
      setEmail('');
    }
    loadDepartmentHistory(deptName, stream);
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

  // Fetch department submission history
  const loadDepartmentHistory = async (deptName: string, deptType: string) => {
    if (!deptName) return;
    setLoadingHistory(true);
    try {
      if (IS_TEST_MODE) {
        setDeptHistory([]);
        return;
      }
      const { data } = await supabase
        .from('reports')
        .select('*')
        .eq('dept', deptName)
        .eq('type', deptType)
        .order('created_at', { ascending: false });

      if (data) {
        setDeptHistory(data as Report[]);
      }
    } catch (e) {
      console.warn('Could not load department history:', e);
    } finally {
      setLoadingHistory(false);
    }
  };

  // Quarter months definition (Sep-Nov: Q1, Dec-Feb: Q2, Mar-May: Q3, Jun-Aug: Q4)
  const quarterMonths = useMemo(() => {
    const yr = new Date().getFullYear();
    if (quarter === 'Quarter 1') {
      return [
        { key: `${yr}-09`, label: `September ${yr}` },
        { key: `${yr}-10`, label: `October ${yr}` },
        { key: `${yr}-11`, label: `November ${yr}` },
      ];
    } else if (quarter === 'Quarter 2') {
      return [
        { key: `${yr}-12`, label: `December ${yr}` },
        { key: `${yr + 1}-01`, label: `January ${yr + 1}` },
        { key: `${yr + 1}-02`, label: `February ${yr + 1}` },
      ];
    } else if (quarter === 'Quarter 3') {
      return [
        { key: `${yr + 1}-03`, label: `March ${yr + 1}` },
        { key: `${yr + 1}-04`, label: `April ${yr + 1}` },
        { key: `${yr + 1}-05`, label: `May ${yr + 1}` },
      ];
    } else if (quarter === 'Quarter 4') {
      return [
        { key: `${yr + 1}-06`, label: `June ${yr + 1}` },
        { key: `${yr + 1}-07`, label: `July ${yr + 1}` },
        { key: `${yr + 1}-08`, label: `August ${yr + 1}` },
      ];
    }
    return [];
  }, [quarter]);

  // Activity type options for selected quarter
  const activityOptions = useMemo(() => {
    return getFrameworkOptionsForQuarter(quarter);
  }, [quarter]);

  // Handle Quarter Change
  const handleQuarterChange = (qVal: string) => {
    setQuarter(qVal);
    setMonth('');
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
    setFormattingStatus('Applying standard IIC formatting rules...');

    try {
      const result = await formatDocx(file);
      if (result && result.blob) {
        setFormattedBlob(result.blob);
        setDocStats({ text: result.text, words: result.words, images: result.images });
        setFormattingStatus(`✓ Document formatted to institutional standards (${file.name})`);
      } else {
        setFormattedBlob(file);
        setFormattingStatus('Original document preserved.');
      }
    } catch (e) {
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
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFileSelected(e.dataTransfer.files[0]);
    }
  };

  const handleClearFile = () => {
    setSelectedFile(null);
    setFormattedBlob(null);
    setDocStats(null);
    setFormattingStatus('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClearForm = () => {
    setStream('SF');
    setSelectedDeptName('');
    setDeptSearchQuery('');
    setSelectedFacultyId('');
    setMobile('');
    setEmail('');
    setQuarter('Quarter 2');
    setMonth('');
    setActivityType('');
    setReportTitle('');
    handleClearFile();
    setQueryText('');
    setSubmitError(null);
    setDeptHistory([]);
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!stream) {
      setSubmitError('Please select Aided or SF in Field 1.');
      return;
    }
    if (!selectedDeptName) {
      setSubmitError('Please select your department in Field 2.');
      return;
    }
    if (!selectedFacultyId) {
      setSubmitError('Please select the faculty name in Field 3.');
      return;
    }
    if (!mobile.trim() || !email.trim()) {
      setSubmitError('Faculty mobile number and email are required (Fields 4 & 5).');
      return;
    }

    const hasReport = !!selectedFile;
    const hasQuery = !!queryText.trim();

    if (!hasReport && !hasQuery) {
      setSubmitError('Please either attach a report (Fields 8-10) or describe your difficulty in Field 11.');
      return;
    }

    if (hasReport) {
      if (!quarter) {
        setSubmitError('Please select the quarter in Field 6.');
        return;
      }
      if (!month) {
        setSubmitError('Please select the month of activity in Field 7.');
        return;
      }
      if (!activityType) {
        setSubmitError('Please select the activity type in Field 8.');
        return;
      }
      if (!reportTitle.trim()) {
        setSubmitError('Please enter the report title in Field 9.');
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

      // Case A: Query only
      if (!hasReport && hasQuery) {
        const queryPayload = {
          ...basePayload,
          title: reportTitle.trim() || null,
          query: queryText.trim(),
        };

        if (!IS_TEST_MODE) {
          await supabase.from('queries').insert(queryPayload);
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
        const { error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(storagePath, fileToUpload, {
            contentType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            upsert: false,
          });

        if (uploadError) {
          throw uploadError;
        }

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
      loadDepartmentHistory(selectedDeptName, stream);
    } catch (err: any) {
      console.error('Submission failed:', err);
      setSubmitError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="with-ticker" style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <div className="wrap" style={{ flex: 1, paddingBottom: '70px' }}>
        {/* Institutional Masthead (Screenshots 1 & 2) */}
        <header className="masthead">
          <div className="brand">
            <div className="college">PSG College of Arts &amp; Science</div>
            <div className="centre">Centre for Innovation, Incubation &amp; Entrepreneurship</div>
            <h1>IIC Report Submission</h1>
          </div>
        </header>

        <main id="main" className="panel" style={{ marginTop: '20px' }}>
          {/* Submission Success Screen */}
          {submitSuccess ? (
            <div className="box done" id="s_done">
              <h2 id="s_doneTitle">
                {submitSuccess.type === 'report' ? 'Report submitted' : 'Query received'}
              </h2>
              <dl className="kv" id="s_doneList">
                <dt>Department</dt>
                <dd>
                  {submitSuccess.departmentName} <span className="tag">{stream}</span>
                </dd>
                <dt>Faculty</dt>
                <dd>{submitSuccess.facultyName}</dd>
                <dt>Email</dt>
                <dd>{submitSuccess.email}</dd>
                {submitSuccess.title && (
                  <>
                    <dt>Report title</dt>
                    <dd>{submitSuccess.title}</dd>
                  </>
                )}
                {submitSuccess.quarter && (
                  <>
                    <dt>Quarter</dt>
                    <dd>{submitSuccess.quarter}</dd>
                  </>
                )}
                {submitSuccess.month && (
                  <>
                    <dt>Month</dt>
                    <dd>{submitSuccess.month}</dd>
                  </>
                )}
                {submitSuccess.fileName && (
                  <>
                    <dt>Report file</dt>
                    <dd>{submitSuccess.fileName}</dd>
                  </>
                )}
                {submitSuccess.queryText && (
                  <>
                    <dt>Query</dt>
                    <dd>{submitSuccess.queryText}</dd>
                  </>
                )}
              </dl>
              <p className="hint" id="s_doneStatus" style={{ marginTop: '12px' }}>
                Confirmation has been sent to <b>{submitSuccess.email}</b>. Submission ID:{' '}
                <code>{submitSuccess.id}</code>
              </p>
              <div className="row" style={{ marginTop: '18px' }}>
                <button
                  className="btn"
                  type="button"
                  onClick={() => {
                    setSubmitSuccess(null);
                    handleClearForm();
                  }}
                >
                  Submit another report
                </button>
              </div>
            </div>
          ) : (
            /* Main Form (Screenshots 1 & 2) */
            <form className="box" id="subForm" onSubmit={handleSubmit} noValidate>
              <div style={{ display: 'grid', gap: '4px' }}>
                <h2>Submit your department's IIC report</h2>
                <p className="hint">
                  Fill in fields 1–7, then either <b>attach your report</b> (fields 8 to 10) or, if you
                  can't submit it, <b>describe your difficulty</b> in field 11. You'll get an email when
                  it's received and when it's verified or answered.
                </p>
              </div>

              {/* Template Download Cards */}
              <div className="tmpl">
                <div className="tmpl-text">
                  <b>IIC event report format (Word)</b>
                  <span className="hint">
                    Write your report in this format and upload it in field 10. The event title must
                    contain words like Innovation, Entrepreneurship, Incubation, Start-Up or IPR, or MIC
                    will not take it for verification.
                  </span>
                </div>
                <a
                  className="btn small"
                  href="/templates/IIC_Report_Template.docx"
                  download="IIC_Report_Template.docx"
                >
                  Download template
                </a>
              </div>

              <div className="tmpl">
                <div className="tmpl-text">
                  <b>IIC event poster template</b>
                  <span className="hint">
                    Use this layout for the event poster: department, event title, resource person, date,
                    venue and time. Attach the poster in your report.
                  </span>
                </div>
                <a
                  className="btn small"
                  href="/templates/IIC_Poster_Template.jpg"
                  download="IIC_Poster_Template.jpg"
                >
                  Download poster template
                </a>
              </div>

              {/* 11 Numbered Fields inside .grid */}
              <div className="grid">
                {/* 1. Aided or SF */}
                <label>
                  <span>
                    <span className="num">1</span>Aided or SF
                  </span>
                  <select
                    id="s_type"
                    value={stream}
                    onChange={(e) => handleStreamChange(e.target.value as DepartmentType)}
                    required
                  >
                    <option value="">Select…</option>
                    <option value="Aided">Aided</option>
                    <option value="SF">SF</option>
                  </select>
                </label>

                {/* 2. Department name (Searchable combobox matching Screenshot 2) */}
                <div className="field combo" style={{ position: 'relative' }}>
                  <label htmlFor="s_deptSearch">
                    <span className="num">2</span>Department name
                  </label>
                  <input
                    id="s_deptSearch"
                    type="text"
                    role="combobox"
                    aria-autocomplete="list"
                    aria-expanded={deptComboOpen}
                    autoComplete="off"
                    spellCheck="false"
                    placeholder="Type to search, e.g. commerce"
                    value={deptSearchQuery}
                    onChange={(e) => {
                      setDeptSearchQuery(e.target.value);
                      setDeptComboOpen(true);
                      if (selectedDeptName && e.target.value !== selectedDeptName) {
                        setSelectedDeptName('');
                        setSelectedFacultyId('');
                        setMobile('');
                        setEmail('');
                      }
                    }}
                    onFocus={() => setDeptComboOpen(true)}
                  />
                  {deptComboOpen && (
                    <ul
                      id="s_deptList"
                      className="combo-list"
                      role="listbox"
                      aria-label="Departments"
                      style={{
                        position: 'absolute',
                        top: '100%',
                        left: 0,
                        right: 0,
                        zIndex: 50,
                        maxHeight: '220px',
                        overflowY: 'auto',
                        background: 'var(--surface)',
                        border: '1px solid var(--line)',
                        borderRadius: '0 0 var(--radius) var(--radius)',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.5)',
                        margin: 0,
                        padding: '4px 0',
                        listStyle: 'none',
                      }}
                    >
                      {filteredDepts.length > 0 ? (
                        filteredDepts.map((d) => (
                          <li
                            key={d}
                            style={{
                              padding: '8px 12px',
                              cursor: 'pointer',
                              fontSize: '14px',
                              color: 'var(--fg)',
                              borderBottom: '1px solid rgba(255,255,255,0.03)',
                            }}
                            onMouseEnter={(e) => {
                              (e.currentTarget as HTMLElement).style.background = 'var(--sunk)';
                            }}
                            onMouseLeave={(e) => {
                              (e.currentTarget as HTMLElement).style.background = 'transparent';
                            }}
                            onClick={() => handleDeptSelect(d)}
                          >
                            {d}
                          </li>
                        ))
                      ) : (
                        <li style={{ padding: '8px 12px', color: 'var(--muted)', fontSize: '13px' }}>
                          No matching department in {stream}
                        </li>
                      )}
                    </ul>
                  )}
                </div>

                {/* 3. Faculty name */}
                <label>
                  <span>
                    <span className="num">3</span>Faculty name
                  </span>
                  <select
                    id="s_fac"
                    value={selectedFacultyId}
                    onChange={(e) => handleFacultyChange(e.target.value)}
                    disabled={!selectedDeptName}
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
                </label>

                {/* 4. Mobile number */}
                <label>
                  <span>
                    <span className="num">4</span>Mobile number
                  </span>
                  <input
                    id="s_mob"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                    placeholder="Fills in from faculty"
                    readOnly={!!selectedFaculty?.mobile}
                  />
                </label>

                {/* 5. Email */}
                <label>
                  <span>
                    <span className="num">5</span>Email
                  </span>
                  <input
                    id="s_email"
                    type="email"
                    maxLength={150}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Fills in from faculty"
                    readOnly={!!selectedFaculty?.email}
                  />
                </label>

                {/* 6. Quarter */}
                <label>
                  <span>
                    <span className="num">6</span>Quarter
                  </span>
                  <select
                    id="s_q"
                    value={quarter}
                    onChange={(e) => handleQuarterChange(e.target.value)}
                    required
                  >
                    <option value="">Select…</option>
                    <option value="Quarter 1">Quarter 1 (Sep – Nov)</option>
                    <option value="Quarter 2">Quarter 2 (Dec – Feb)</option>
                    <option value="Quarter 3">Quarter 3 (Mar – May)</option>
                    <option value="Quarter 4">Quarter 4 (Jun – Aug)</option>
                  </select>
                </label>

                {/* 7. Month of activity */}
                <label>
                  <span>
                    <span className="num">7</span>Month of activity{' '}
                    <span className="hint" style={{ fontWeight: 400 }}>
                      — reports are accepted until the 10th of the next month
                    </span>
                  </span>
                  <select
                    id="s_month"
                    value={month}
                    onChange={(e) => setMonth(e.target.value)}
                    disabled={!quarter}
                    required
                  >
                    <option value="">{!quarter ? 'Select quarter first' : 'Select…'}</option>
                    {quarterMonths.map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </label>

                {/* 8. Activity type (Full width) */}
                <div className="full">
                  <label htmlFor="s_act" style={{ marginBottom: '6px' }}>
                    <span>
                      <span className="num">8</span>Activity type{' '}
                      <span className="hint" style={{ fontWeight: 400 }}>
                        — the IIC calendar activity, important day, NIRF Innovation component, NISP item
                        or prescribed R&amp;D activity this report is for
                      </span>
                    </span>
                  </label>
                  <ActivitySelect
                    options={activityOptions}
                    value={activityType}
                    onChange={(val) => setActivityType(val)}
                    quarter={quarter}
                    required={!!selectedFile}
                  />
                </div>

                {/* 9. Report title (Full width) */}
                <label className="full">
                  <span>
                    <span className="num">9</span>Report title
                  </span>
                  <input
                    id="s_title"
                    value={reportTitle}
                    onChange={(e) => setReportTitle(e.target.value)}
                    placeholder="e.g. Session on Design Thinking and Ideation"
                    maxLength={300}
                    required={!!selectedFile}
                  />
                </label>

                {/* 10. Report file (Full width) */}
                <div className="full">
                  <label htmlFor="s_file">
                    <span>
                      <span className="num">10</span>Report file{' '}
                      <span className="hint" style={{ fontWeight: 400 }}>
                        — Word (.docx) only, up to 5 MB
                      </span>
                    </span>
                  </label>
                  <div
                    className="drop"
                    id="s_drop"
                    onDragOver={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                    }}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    style={{ cursor: 'pointer' }}
                  >
                    <input
                      ref={fileInputRef}
                      id="s_file"
                      type="file"
                      accept=".docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                      style={{ display: 'none' }}
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          handleFileSelected(e.target.files[0]);
                        }
                      }}
                    />
                    <span className="hint" id="s_fileInfo">
                      {selectedFile
                        ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                        : 'No file chosen.'}
                    </span>
                    {selectedFile && (
                      <button
                        type="button"
                        className="btn ghost small"
                        id="s_clear"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleClearFile();
                        }}
                      >
                        Remove file
                      </button>
                    )}
                  </div>
                  {/* Word formatting notification & preview */}
                  {formattingStatus && (
                    <div
                      style={{
                        marginTop: '8px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        fontSize: '13px',
                        color: 'var(--accent)',
                      }}
                    >
                      <span>{formattingStatus}</span>
                      {formattedBlob && !isFormatting && (
                        <button
                          type="button"
                          className="btn ghost small"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDownloadPreview();
                          }}
                        >
                          Download formatted preview
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* 11. Queries / Difficulties (Full width) */}
                <label className="full">
                  <span>
                    <span className="num">11</span>Queries / Difficulties{' '}
                    <span className="hint" style={{ fontWeight: 400 }}>
                      — if you can't submit the report, explain why here and leave 8 to 10 empty
                    </span>
                  </span>
                  <textarea
                    id="s_query"
                    rows={3}
                    maxLength={1000}
                    value={queryText}
                    onChange={(e) => setQueryText(e.target.value)}
                    placeholder="e.g. The event was postponed to next month, or the upload is not working. The CII&amp;E team will get back to you."
                  />
                </label>
              </div>

              {/* Submit Button & Error Row */}
              <div className="row" style={{ marginTop: '16px' }}>
                <button className="btn" type="submit" id="s_btn" disabled={submitting}>
                  {submitting ? 'Submitting…' : 'Submit'}
                </button>
                {submitError && (
                  <span className="msg err" id="s_msg" role="status">
                    {submitError}
                  </span>
                )}
              </div>
            </form>
          )}

          {/* Department Reports History Box */}
          {selectedDeptName && (
            <div className="box" id="s_histBox" style={{ marginTop: '24px' }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h2 id="s_histTitle">Reports from {selectedDeptName}</h2>
                <button
                  className="btn ghost small"
                  type="button"
                  id="s_refresh"
                  onClick={() => loadDepartmentHistory(selectedDeptName, stream)}
                >
                  {loadingHistory ? 'Loading…' : 'Refresh'}
                </button>
              </div>
              <div className="scroll" id="s_hist" style={{ marginTop: '12px' }}>
                {deptHistory.length > 0 ? (
                  <table>
                    <thead>
                      <tr>
                        <th>Quarter</th>
                        <th>Month</th>
                        <th>Report title</th>
                        <th>File</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {deptHistory.map((rep) => (
                        <tr key={rep.id}>
                          <td>{rep.quarter || '—'}</td>
                          <td>{formatMonthLabel(rep.month) || rep.month || '—'}</td>
                          <td>
                            <b>{rep.title}</b>
                          </td>
                          <td style={{ whiteSpace: 'nowrap' }}>
                            <span className="hint">{rep.file_name}</span>
                          </td>
                          <td>
                            <span
                              className={`pill ${
                                rep.verification === 'Verified'
                                  ? 'p-ok'
                                  : rep.verification === 'Rejected'
                                  ? 'p-bad'
                                  : 'p-warn'
                              }`}
                            >
                              {rep.verification || 'Pending Verification'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="hint" style={{ padding: '8px 0', margin: 0 }}>
                    No reports submitted by this department yet.
                  </p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Full-width continuous bottom ticker strip (Screenshot 1 & 2) */}
      <div
        className="ticker"
        role="marquee"
        aria-label="IIC verticals: Entrepreneurship, Innovation, Incubation, IPR, Startup"
      >
        <div className="tk-track">
          <div className="tk-group">
            <span className="tk-item">ENTREPRENEURSHIP</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">INNOVATION</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">INCUBATION</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">IPR</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">STARTUP</span>
          </div>
          <div className="tk-group" aria-hidden="true">
            <span className="tk-item">ENTREPRENEURSHIP</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">INNOVATION</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">INCUBATION</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">IPR</span>
            <span className="tk-sep" aria-hidden="true">
              ◆
            </span>
            <span className="tk-item">STARTUP</span>
          </div>
        </div>
      </div>
    </div>
  );
};
