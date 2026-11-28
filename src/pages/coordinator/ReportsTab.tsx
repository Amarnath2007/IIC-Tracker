import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Download,
  ExternalLink,
  Trash2,
  CheckCircle,
  XCircle,
  RotateCcw,
  RotateCw,
  Loader2,
  Sparkles,
  FileText,
  AlertCircle,
  Copy,
  Check,
  Eye,
  EyeOff,
  FileSpreadsheet,
} from 'lucide-react';
import type { Report, VerificationStatus } from '@/types';
import { StatusBadge, StreamBadge } from '@/components/common/Badge';
import {
  QUARTERS,
  VERIFICATION_STATUSES,
  formatDate,
  formatShortQuarter,
  formatMonthLabel,
  getLateInfo,
  formatFileSize,
} from '@/utils/common';
import { getFrameworkLabel, getPolicyClassification, matchesPolicyFilter } from '@/utils/framework';
import { exportReportsToExcel, exportReportsToPdf } from '@/utils/export';
import { supabase, STORAGE_BUCKET, IS_TEST_MODE } from '@/services/supabase';
import { recheckReportWithAi } from '@/services/aiReview';

interface ReportsTabProps {
  reports: Report[];
  onUpdateReport: (id: string, updates: Partial<Report>) => Promise<void>;
  onDeleteReport: (report: Report) => Promise<void>;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  reports,
  onUpdateReport,
  onDeleteReport,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterQuarter, setFilterQuarter] = useState('');
  const [filterMonth, setFilterMonth] = useState('');
  const [filterStream, setFilterStream] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [filterLate, setFilterLate] = useState('');
  const [filterRead, setFilterRead] = useState('');
  const [filterPolicy, setFilterPolicy] = useState('');

  // Selected report for AI review modal
  const [aiModalReport, setAiModalReport] = useState<Report | null>(null);

  // Copied token indicator
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Re-checking AI indicator
  const [recheckingId, setRecheckingId] = useState<string | null>(null);

  const handleRecheck = async (r: Report) => {
    setRecheckingId(r.id);
    try {
      const updates = await recheckReportWithAi(r);
      await onUpdateReport(r.id, updates);
      if (aiModalReport && aiModalReport.id === r.id) {
        setAiModalReport((prev) => (prev ? { ...prev, ...updates } : null));
      }
    } catch (err: any) {
      console.error('AI Re-check failed:', err);
      alert('AI Audit error: ' + (err.message || 'Please verify Gemini API key.'));
    } finally {
      setRecheckingId(null);
    }
  };

  // Department names for filter
  const deptNames = useMemo(() => {
    const list = reports
      .filter((r) => !filterStream || r.type === filterStream)
      .map((r) => r.dept);
    return Array.from(new Set(list)).sort((a, b) => a.localeCompare(b));
  }, [reports, filterStream]);

  // Months with reports
  const availableMonths = useMemo(() => {
    const list = reports
      .filter((r) => !filterQuarter || r.quarter === filterQuarter)
      .map((r) => r.month)
      .filter(Boolean);
    return Array.from(new Set(list)).sort().reverse();
  }, [reports, filterQuarter]);

  // Filtered reports
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (filterStream && r.type !== filterStream) return false;
      if (filterDept && r.dept !== filterDept) return false;
      if (filterQuarter && r.quarter !== filterQuarter) return false;
      if (filterMonth && r.month !== filterMonth) return false;
      if (filterStatus && r.verification !== filterStatus) return false;

      const late = getLateInfo(r).late;
      if (filterLate === 'late' && !late) return false;
      if (filterLate === 'ontime' && late) return false;

      const unread = !r.seen_at;
      if (filterRead === 'unread' && !unread) return false;
      if (filterRead === 'read' && unread) return false;

      if (!matchesPolicyFilter(r, filterPolicy)) return false;

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchesTitle = (r.title || '').toLowerCase().includes(query);
        const matchesDept = (r.dept || '').toLowerCase().includes(query);
        const matchesFaculty = (r.faculty || '').toLowerCase().includes(query);
        const matchesRemarks = (r.remarks || '').toLowerCase().includes(query);
        if (!matchesTitle && !matchesDept && !matchesFaculty && !matchesRemarks) return false;
      }

      return true;
    });
  }, [
    reports,
    filterStream,
    filterDept,
    filterQuarter,
    filterMonth,
    filterStatus,
    filterLate,
    filterRead,
    filterPolicy,
    searchTerm,
  ]);

  const handleDownload = async (r: Report) => {
    if (r.drive_url) {
      window.open(r.drive_url, '_blank');
      return;
    }

    if (IS_TEST_MODE) {
      alert(`Test Mode: Downloading mock report "${r.file_name}"`);
      return;
    }

    try {
      const { data, error } = await supabase.storage.from(STORAGE_BUCKET).download(r.file_path);
      if (error) throw error;
      if (data) {
        const url = URL.createObjectURL(data);
        const a = document.createElement('a');
        a.href = url;
        a.download = r.file_name;
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          URL.revokeObjectURL(url);
          a.remove();
        }, 1000);
      }
    } catch (err: any) {
      alert(`Could not download file: ${err.message || err}`);
    }
  };

  const handleCopyFixLink = (r: Report) => {
    const url = `${window.location.origin}/submit?fix=${r.id}&t=${r.edit_token}`;
    navigator.clipboard.writeText(url);
    setCopiedId(r.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const toggleReadStatus = (r: Report) => {
    const isUnread = !r.seen_at;
    onUpdateReport(r.id, { seen_at: isUnread ? new Date().toISOString() : null });
  };

  return (
    <div className="space-y-6">
      {/* Top Filter and Search Bar */}
      <div className="bg-white rounded-2xl p-5 border border-[#DFEAE2] shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Search Box */}
          <div className="relative w-full sm:w-80">
            <Search className="w-4 h-4 text-[#64756B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search title, department, faculty…"
              className="w-full text-xs border border-[#DFEAE2] rounded-xl pl-10 pr-4 py-2.5 bg-[#F5F9F6] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#198754] transition-all"
            />
          </div>

          {/* Export Actions */}
          <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => exportReportsToExcel(filteredReports, 'Filtered Reports')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-[#145A42] bg-[#DDF3E8] hover:bg-[#BCE5D2] border border-[#BCE5D2] transition-colors shadow-xs"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#198754]" />
              <span>Export Excel</span>
            </button>
            <button
              type="button"
              onClick={() => exportReportsToPdf(filteredReports, 'Filtered Reports')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-800 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors shadow-xs"
            >
              <Download className="w-4 h-4 text-rose-600" />
              <span>Export PDF</span>
            </button>
          </div>
        </div>

        {/* Multi-Filters Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 pt-2 border-t border-[#DFEAE2] text-xs">
          {/* Quarter */}
          <select
            value={filterQuarter}
            onChange={(e) => setFilterQuarter(e.target.value)}
            className="border border-[#DFEAE2] rounded-xl px-2.5 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">All Quarters</option>
            {QUARTERS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>

          {/* Month */}
          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="border border-[#DFEAE2] rounded-xl px-2.5 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">All Months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          {/* Stream */}
          <select
            value={filterStream}
            onChange={(e) => {
              setFilterStream(e.target.value);
              setFilterDept('');
            }}
            className="border border-[#DFEAE2] rounded-xl px-2.5 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">Aided &amp; SF</option>
            <option value="Aided">Aided</option>
            <option value="SF">SF</option>
          </select>

          {/* Department */}
          <select
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            className="border border-[#DFEAE2] rounded-xl px-2.5 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">All Departments</option>
            {deptNames.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          {/* Verification Status */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="border border-[#DFEAE2] rounded-xl px-2.5 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">All Statuses</option>
            {VERIFICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {/* Late / On-time */}
          <select
            value={filterLate}
            onChange={(e) => setFilterLate(e.target.value)}
            className="border border-[#DFEAE2] rounded-xl px-2.5 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">Timing: All</option>
            <option value="ontime">On Time</option>
            <option value="late">Late Submission</option>
          </select>

          {/* Read / Unread */}
          <select
            value={filterRead}
            onChange={(e) => setFilterRead(e.target.value)}
            className="border border-[#DFEAE2] rounded-xl px-2.5 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
          >
            <option value="">All Items</option>
            <option value="unread">Unread Only</option>
            <option value="read">Read Only</option>
          </select>
        </div>
      </div>

      {/* Reports Count Summary */}
      <div className="flex items-center justify-between text-xs text-[#64756B] px-1">
        <span>
          Showing <b className="text-[#1C3027]">{filteredReports.length}</b> of <b className="text-[#1C3027]">{reports.length}</b> total reports
        </span>
      </div>

      {/* Main Reports Table */}
      <div className="bg-white rounded-2xl border border-[#DFEAE2] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#DFEAE2] bg-[#F5F9F6] text-[#64756B] font-semibold whitespace-nowrap">
                <th className="py-3 px-3 text-center">#</th>
                <th className="py-3 px-3">Stream / Dept</th>
                <th className="py-3 px-3">Faculty &amp; Mobile</th>
                <th className="py-3 px-3">Period</th>
                <th className="py-3 px-3" style={{ minWidth: 220 }}>
                  Report Title &amp; Activity
                </th>
                <th className="py-3 px-3">File / Drive</th>
                <th className="py-3 px-3">AI Review</th>
                <th className="py-3 px-3">Verification</th>
                <th className="py-3 px-3" style={{ minWidth: 200 }}>
                  Coordinator Remarks
                </th>
                <th className="py-3 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFEAE2]">
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-[#64756B]">
                    No reports match the selected filters.
                  </td>
                </tr>
              ) : (
                filteredReports.map((r, i) => {
                  const late = getLateInfo(r);
                  const isUnread = !r.seen_at;

                  return (
                    <tr
                      key={r.id}
                      className={`hover:bg-[#F5F9F6]/70 transition-colors ${
                        isUnread ? 'bg-amber-50/20 font-medium' : ''
                      }`}
                    >
                      {/* S.No + Unread toggle */}
                      <td className="py-3 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => toggleReadStatus(r)}
                          title={isUnread ? 'Mark as read' : 'Mark as unread'}
                          className="hover:scale-125 transition-transform"
                        >
                          <span
                            className={`w-2.5 h-2.5 rounded-full inline-block ${
                              isUnread ? 'bg-amber-500' : 'bg-slate-300'
                            }`}
                          />
                        </button>
                        <span className="block text-[10px] text-[#64756B] mt-0.5">{i + 1}</span>
                      </td>

                      {/* Stream & Department */}
                      <td className="py-3 px-3">
                        <span className="font-bold text-[#145A42] block">{r.dept}</span>
                        <div className="mt-1 flex items-center gap-1.5">
                          <StreamBadge type={r.type} />
                          {late.late && (
                            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-800">
                              Late ({late.days}d)
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Faculty & Mobile */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-semibold text-[#1C3027] block">{r.faculty}</span>
                        <span className="text-[11px] text-[#64756B] block">{r.mobile}</span>
                        {r.email && <span className="text-[10px] text-[#64756B]">{r.email}</span>}
                      </td>

                      {/* Period */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-bold text-[#145A42] block">
                          {formatShortQuarter(r.quarter)}
                        </span>
                        <span className="text-[#64756B] text-[11px] block">
                          {formatMonthLabel(r.month)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {formatDate(r.created_at)}
                        </span>
                      </td>

                      {/* Title & Activity */}
                      <td className="py-3 px-3">
                        <p className="font-semibold text-[#1C3027] line-clamp-2 leading-relaxed">
                          {r.title}
                        </p>
                        <span className="inline-block text-[11px] text-[#198754] font-medium mt-1">
                          {getFrameworkLabel(r.iic_activity)}
                        </span>
                        {r.query && (
                          <div className="mt-1.5 p-2 rounded bg-amber-50/80 border border-amber-200 text-amber-900 text-[11px]">
                            <span className="font-bold">Faculty Query: </span>
                            {r.query}
                          </div>
                        )}
                      </td>

                      {/* File / Drive */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col gap-1">
                          {r.drive_url ? (
                            <a
                              href={r.drive_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#198754] hover:underline"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open in Drive</span>
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleDownload(r)}
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#145A42] hover:text-[#198754]"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span className="truncate max-w-[120px]" title={r.file_name}>
                                {r.file_name || 'Download'}
                              </span>
                            </button>
                          )}
                          <span className="text-[10px] text-[#64756B]">
                            {formatFileSize(r.file_size)}
                            {r.formatted && ' · Formatted'}
                          </span>

                          {/* Correction token link */}
                          {r.verification === 'Returned for Correction' && r.edit_token && (
                            <button
                              type="button"
                              onClick={() => handleCopyFixLink(r)}
                              className="inline-flex items-center gap-1 text-[10px] font-semibold text-amber-700 hover:text-amber-800 mt-1"
                            >
                              {copiedId === r.id ? (
                                <>
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>Link copied!</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="w-3 h-3" />
                                  <span>Copy fix link</span>
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      </td>

                      {/* AI Review Badge / Trigger */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          {r.ai_score != null ? (
                            <button
                              type="button"
                              onClick={() => setAiModalReport(r)}
                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border transition-colors ${
                                r.ai_decision === 'Verified'
                                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                  : 'bg-amber-50 text-amber-700 border-amber-200 hover:bg-amber-100'
                              }`}
                            >
                              <Sparkles className="w-3 h-3" />
                              <span>AI {r.ai_score}/100</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleRecheck(r)}
                              disabled={recheckingId === r.id}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 bg-[#F5F9F6] text-slate-600 hover:bg-[#DDF3E8] hover:text-[#198754] hover:border-[#BCE5D2] transition-all"
                            >
                              {recheckingId === r.id ? (
                                <>
                                  <Loader2 className="w-3 h-3 animate-spin text-[#198754]" />
                                  <span>Auditing…</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-3 h-3 text-amber-500" />
                                  <span>Run AI Check</span>
                                </>
                              )}
                            </button>
                          )}

                          {/* Re-audit button */}
                          {r.ai_score != null && (
                            <button
                              type="button"
                              onClick={() => handleRecheck(r)}
                              disabled={recheckingId === r.id}
                              title="Re-run AI audit with Gemini"
                              className="p-1 rounded-lg text-slate-400 hover:text-[#198754] hover:bg-[#DDF3E8]/50 transition-colors"
                            >
                              <RotateCw className={`w-3.5 h-3.5 ${recheckingId === r.id ? 'animate-spin text-[#198754]' : ''}`} />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* Verification Status Selector */}
                      <td className="py-3 px-3 whitespace-nowrap">
                        <select
                          value={r.verification}
                          onChange={(e) =>
                            onUpdateReport(r.id, {
                              verification: e.target.value as VerificationStatus,
                            })
                          }
                          className="text-xs font-semibold rounded-lg border border-[#DFEAE2] px-2.5 py-1.5 bg-white text-[#145A42] focus:outline-none focus:ring-2 focus:ring-[#198754]"
                        >
                          {VERIFICATION_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>

                      {/* Remarks Editor */}
                      <td className="py-3 px-3">
                        <textarea
                          defaultValue={r.remarks || ''}
                          onBlur={(e) => {
                            if (e.target.value !== (r.remarks || '')) {
                              onUpdateReport(r.id, { remarks: e.target.value });
                            }
                          }}
                          placeholder="Add verification remarks…"
                          rows={2}
                          className="w-full text-xs border border-[#DFEAE2] rounded-lg p-2 bg-white text-[#1C3027] focus:outline-none focus:ring-1 focus:ring-[#198754]"
                        />
                      </td>

                      {/* Delete Action */}
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteReport(r)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors"
                          title="Delete report"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* AI Review Details Modal */}
      {aiModalReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl p-6 max-w-lg w-full border border-[#DFEAE2] shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#DFEAE2]">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-[#198754]" />
                <h3 className="text-base font-bold text-[#1C3027]">Gemini AI Document Audit</h3>
              </div>
              <button
                type="button"
                onClick={() => setAiModalReport(null)}
                className="text-[#64756B] hover:text-[#1C3027] font-bold text-lg"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between items-center p-3 rounded-2xl bg-[#F5F9F6] border border-[#DFEAE2]">
                <div>
                  <span className="text-[#64756B] block">AI Integrity Score</span>
                  <span className="text-xl font-bold text-[#145A42]">
                    {aiModalReport.ai_score}/100
                  </span>
                </div>
                <StatusBadge status={aiModalReport.ai_decision} />
              </div>

              {aiModalReport.ai_review?.summary && (
                <div>
                  <span className="font-bold text-[#1C3027] block mb-1">Executive Summary</span>
                  <p className="text-[#64756B] bg-[#F5F9F6] p-3 rounded-xl border border-[#DFEAE2]">
                    {aiModalReport.ai_review.summary}
                  </p>
                </div>
              )}

              {/* Beneficiaries & Metadata */}
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl border border-[#DFEAE2] bg-[#F5F9F6]">
                  <span className="text-[#64756B] block">Total Beneficiaries</span>
                  <span className="font-bold text-[#145A42]">
                    {aiModalReport.ai_review?.beneficiaries?.total || '—'}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl border border-[#DFEAE2] bg-[#F5F9F6]">
                  <span className="text-[#64756B] block">Content Volume</span>
                  <span className="font-bold text-[#145A42]">
                    {aiModalReport.ai_review?.words || '—'} words ·{' '}
                    {aiModalReport.ai_review?.images ?? '—'} images
                  </span>
                </div>
              </div>

              {/* Audit Checks */}
              {aiModalReport.ai_review?.checks && aiModalReport.ai_review.checks.length > 0 && (
                <div>
                  <span className="font-bold text-[#1C3027] block mb-1">Document Quality Checks</span>
                  <ul className="space-y-1.5">
                    {aiModalReport.ai_review.checks.map((chk, i) => (
                      <li
                        key={i}
                        className={`p-2 rounded-xl flex items-start gap-2 border ${
                          chk.pass
                            ? 'bg-[#EBF7F0] border-[#CDEED9] text-[#145A42]'
                            : 'bg-rose-50 border-rose-200 text-rose-900'
                        }`}
                      >
                        {chk.pass ? (
                          <CheckCircle className="w-4 h-4 text-[#198754] shrink-0 mt-0.5" />
                        ) : (
                          <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                        )}
                        <span>
                          <b>{chk.id}:</b> {chk.note}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-[#DFEAE2]">
              <button
                type="button"
                onClick={() => handleRecheck(aiModalReport)}
                disabled={recheckingId === aiModalReport.id}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#145A42] bg-[#DDF3E8] hover:bg-[#BCE5D2] border border-[#BCE5D2] transition-colors"
              >
                <RotateCw className={`w-3.5 h-3.5 ${recheckingId === aiModalReport.id ? 'animate-spin' : ''}`} />
                <span>{recheckingId === aiModalReport.id ? 'Auditing with Gemini…' : 'Re-Review Report with AI'}</span>
              </button>

              <button
                type="button"
                onClick={() => setAiModalReport(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-white bg-[#145A42] hover:bg-[#198754] transition-colors shadow-xs"
              >
                Close Audit
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
