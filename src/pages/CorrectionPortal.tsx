import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  FileText,
  UploadCloud,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RefreshCw,
  Sparkles,
  ArrowLeft
} from 'lucide-react';
import { Header } from '@/components/common/Header';
import { StatusBadge } from '@/components/common/Badge';
import { supabase, STORAGE_BUCKET, IS_TEST_MODE } from '@/services/supabase';
import type { Report } from '@/types';
import {
  validateDocxFile,
  sanitizeFileName,
  formatFileSize,
  formatShortQuarter,
  formatMonthLabel,
  getFriendlyErrorMessage
} from '@/utils/common';
import { formatDocx } from '@/utils/docxformat';

export const CorrectionPortal: React.FC = () => {
  const [searchParams] = useSearchParams();
  const reportId = searchParams.get('fix') || searchParams.get('id');
  const token = searchParams.get('t');

  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<Report | null>(null);
  const [loadError, setLoadError] = useState('');

  const [file, setFile] = useState<File | null>(null);
  const [isFormatting, setIsFormatting] = useState(false);
  const [formatNotice, setFormatNotice] = useState('');
  const [fileError, setFileError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    async function fetchReportForCorrection() {
      if (!reportId || !token) {
        setLoadError('Correction link is incomplete. Please check the link from your email.');
        setLoading(false);
        return;
      }

      if (IS_TEST_MODE) {
        setReport({
          id: reportId,
          type: 'Aided',
          dept: 'Physics',
          faculty: 'Dr. K. Balakrishnan',
          mobile: '9842109876',
          email: 'balakrishnan@psgcas.ac.in',
          quarter: 'Quarter 2',
          month: '2026-12',
          title: 'Outreach Program on Innovation & Entrepreneurship in Schools',
          iic_activity: 'Innovation & Entrepreneurship Outreach Program in Schools',
          file_path: 'mock/r4.docx',
          file_name: 'Physics_School_Outreach.docx',
          file_size: 1800000,
          verification: 'Returned for Correction',
          remarks: 'Please attach geotagged photos with date stamp and student attendance list.',
          resubmit_count: 0,
          created_at: '2026-12-18T11:20:00Z'
        });
        setLoading(false);
        return;
      }

      try {
        const { data, error } = await supabase.rpc('report_for_correction', {
          p_id: reportId,
          p_token: token
        });

        if (error) throw error;
        const rep = (data || [])[0];
        if (!rep) {
          throw new Error('This correction link is no longer valid or has already been used.');
        }
        setReport(rep);
      } catch (err: any) {
        console.error('Error loading report for correction:', err);
        setLoadError(getFriendlyErrorMessage(err));
      } finally {
        setLoading(false);
      }
    }

    fetchReportForCorrection();
  }, [reportId, token]);

  const handleFileProcess = async (selectedFile: File) => {
    setFileError('');
    setFormatNotice('');

    const validationErr = await validateDocxFile(selectedFile);
    if (validationErr) {
      setFileError(validationErr);
      setFile(null);
      return;
    }

    setFile(selectedFile);
    setIsFormatting(true);

    try {
      const { blob } = await formatDocx(selectedFile);
      setFile(new File([blob], selectedFile.name, { type: selectedFile.type }));
      setFormatNotice('✓ Document reformatted according to IIC Rules.');
    } catch (err) {
      console.warn('Formatting warning:', err);
    } finally {
      setIsFormatting(false);
    }
  };

  const handleResubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !report) return;

    setSubmitting(true);
    setSubmitError('');

    try {
      const safeName = sanitizeFileName(file.name);
      const newPath = `${report.id}/corrected-${Date.now()}-${safeName}`;

      if (IS_TEST_MODE) {
        await new Promise((r) => setTimeout(r, 600));
        setSubmitSuccess(true);
        setSubmitting(false);
        return;
      }

      // 1. Upload to Supabase Storage
      const { error: uploadErr } = await supabase.storage
        .from(STORAGE_BUCKET)
        .upload(newPath, file, { contentType: file.type, upsert: false });
      if (uploadErr) throw uploadErr;

      // 2. RPC to update report and status back to Pending Verification
      const { error: rpcErr } = await supabase.rpc('resubmit_report', {
        p_id: report.id,
        p_token: token,
        p_file_path: newPath,
        p_file_name: file.name,
        p_file_size: file.size,
        p_formatted: !!formatNotice
      });
      if (rpcErr) throw rpcErr;

      setSubmitSuccess(true);
    } catch (err) {
      console.error('Resubmission error:', err);
      setSubmitError(getFriendlyErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F9F6] flex flex-col">
      <Header variant="department" isTestMode={IS_TEST_MODE} />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-10">
        <div className="mb-6">
          <Link
            to="/submit"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64756B] hover:text-[#145A42] mb-3 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Submission Form</span>
          </Link>
          <h2 className="text-2xl font-bold text-[#145A42] tracking-tight">
            Resubmit Corrected Report
          </h2>
          <p className="text-xs text-[#64756B] mt-1">
            Review the coordinator remarks below and upload your updated Word document.
          </p>
        </div>

        {loading ? (
          <div className="bg-white rounded-2xl p-10 text-center border border-[#DFEAE2] shadow-xs">
            <Loader2 className="w-8 h-8 animate-spin text-[#198754] mx-auto mb-3" />
            <p className="text-xs text-[#64756B]">Loading report details…</p>
          </div>
        ) : loadError ? (
          <div className="bg-white rounded-2xl p-8 border border-rose-200 shadow-xs">
            <div className="w-12 h-12 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4 mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-[#145A42] text-center">Unable to Load Report</h3>
            <p className="text-xs text-rose-700 text-center mt-1">{loadError}</p>
            <div className="mt-6 text-center">
              <Link
                to="/submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#145A42] text-white hover:bg-[#145A42]/90"
              >
                Go to Department Submission Page
              </Link>
            </div>
          </div>
        ) : submitSuccess ? (
          <div className="bg-white rounded-2xl p-8 border border-[#DFEAE2] shadow-xs text-center">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4 mx-auto">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-lg font-bold text-[#145A42]">Corrected Report Submitted!</h3>
            <p className="text-xs text-[#64756B] mt-1.5 max-w-md mx-auto">
              Your corrected file has replaced the previous upload. The status has been reset to{' '}
              <span className="font-semibold text-emerald-700">Pending Verification</span>.
            </p>
            <div className="mt-6">
              <Link
                to="/submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-bold rounded-xl bg-[#145A42] text-white hover:bg-[#145A42]/90 shadow-sm"
              >
                Return to Submission Portal
              </Link>
            </div>
          </div>
        ) : report ? (
          <form onSubmit={handleResubmit} className="space-y-6">
            {submitError && (
              <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {submitError}
              </div>
            )}

            {/* Report Details and Remarks */}
            <div className="bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[#DFEAE2]">
                <span className="text-xs font-semibold text-[#145A42]">Report Information</span>
                <StatusBadge status={report.verification} />
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-[#64756B] block">Department</span>
                  <span className="font-semibold text-[#1C3027]">{report.type} – {report.dept}</span>
                </div>
                <div>
                  <span className="text-[#64756B] block">Period</span>
                  <span className="font-semibold text-[#1C3027]">{formatShortQuarter(report.quarter)} · {formatMonthLabel(report.month)}</span>
                </div>
                <div className="col-span-2">
                  <span className="text-[#64756B] block">Title</span>
                  <span className="font-semibold text-[#1C3027]">{report.title}</span>
                </div>
                <div>
                  <span className="text-[#64756B] block">Current File</span>
                  <span className="text-[#198754] font-medium">{report.file_name}</span>
                </div>
                <div>
                  <span className="text-[#64756B] block">Resubmissions</span>
                  <span className="font-medium text-[#1C3027]">{report.resubmit_count || 0} time(s)</span>
                </div>
              </div>

              {/* Reviewer Remarks */}
              {report.remarks && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs">
                  <span className="font-bold block mb-1">CII&amp;E Coordinator Remarks:</span>
                  <p>{report.remarks}</p>
                </div>
              )}
            </div>

            {/* Upload Updated Document */}
            <div className="bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs">
              <label className="block text-xs font-bold text-[#145A42] mb-2">
                Attach Corrected Word File (.docx)
              </label>

              <div className="border-2 border-dashed border-slate-300 rounded-xl p-6 text-center hover:border-[#198754]/50 transition-colors">
                <input
                  type="file"
                  id="correctionFileInput"
                  accept=".docx"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleFileProcess(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />

                <label htmlFor="correctionFileInput" className="cursor-pointer block">
                  <div className="w-10 h-10 rounded-xl bg-[#DDF3E8] text-[#198754] flex items-center justify-center mx-auto mb-2">
                    <FileText className="w-5 h-5" />
                  </div>
                  {file ? (
                    <div>
                      <span className="text-xs font-semibold text-[#1C3027] block">{file.name}</span>
                      <span className="text-[11px] text-[#64756B]">{formatFileSize(file.size)}</span>
                    </div>
                  ) : (
                    <div>
                      <span className="text-xs font-semibold text-[#198754] hover:underline">
                        Choose corrected Word file
                      </span>
                      <p className="text-[11px] text-[#64756B] mt-1">.docx only, max 5 MB</p>
                    </div>
                  )}
                </label>
              </div>

              {isFormatting && (
                <div className="mt-3 p-2.5 rounded-lg bg-[#DDF3E8] text-[#198754] text-xs flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Formatting document typography and letterhead…</span>
                </div>
              )}

              {formatNotice && (
                <div className="mt-3 p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{formatNotice}</span>
                </div>
              )}

              {fileError && (
                <div className="mt-3 p-2.5 rounded-lg bg-rose-50 text-rose-800 text-xs flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>{fileError}</span>
                </div>
              )}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={!file || submitting || isFormatting}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl font-bold text-xs text-white bg-[#145A42] hover:bg-[#145A42]/90 shadow-sm disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Uploading Corrected Report…</span>
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-4 h-4" />
                    <span>Submit Corrected File</span>
                  </>
                )}
              </button>
            </div>
          </form>
        ) : null}
      </main>
    </div>
  );
};
