import React, { useState, useMemo } from 'react';
import type { Report } from '@/types';
import {
  QUARTERS,
  VERIFICATION_STATUSES,
  formatDate,
  formatMonthLabel,
  getLateInfo,
  formatFileSize,
} from '@/utils/common';
import { matchesPolicyFilter } from '@/utils/framework';
import { exportReportsToExcel, exportReportsToPdf } from '@/utils/export';
import { supabase, STORAGE_BUCKET, IS_TEST_MODE } from '@/services/supabase';
import { recheckReportWithAi } from '@/services/aiReview';

interface ReportsTabProps {
  reports: Report[];
  departments: any[];
  onUpdateReport: (id: string, updates: Partial<Report>) => Promise<void>;
  onDeleteReport: (report: Report) => Promise<void>;
  onRefresh?: () => Promise<void>;
}

export const ReportsTab: React.FC<ReportsTabProps> = ({
  reports,
  onUpdateReport,
  onDeleteReport,
  onRefresh,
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

  // Status message
  const [repMsg, setRepMsg] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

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
        const matchTitle = (r.title || '').toLowerCase().includes(query);
        const matchDept = (r.dept || '').toLowerCase().includes(query);
        const matchFac = (r.faculty || '').toLowerCase().includes(query);
        if (!matchTitle && !matchDept && !matchFac) return false;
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

  const handleStatusChange = async (r: Report, newStatus: string) => {
    try {
      await onUpdateReport(r.id, { verification: newStatus as any, seen_at: new Date().toISOString() });
      setRepMsg({ text: `Updated status for "${r.title}" to ${newStatus}`, type: 'ok' });
      setTimeout(() => setRepMsg(null), 3000);
    } catch (e) {
      setRepMsg({ text: 'Failed to update status', type: 'err' });
    }
  };

  const handleRemarksBlur = async (r: Report, remarks: string) => {
    if (remarks === (r.remarks || '')) return;
    try {
      await onUpdateReport(r.id, { remarks });
      setRepMsg({ text: `Saved remarks for "${r.title}"`, type: 'ok' });
      setTimeout(() => setRepMsg(null), 3000);
    } catch (e) {
      setRepMsg({ text: 'Failed to save remarks', type: 'err' });
    }
  };

  const getDownloadUrl = async (r: Report) => {
    if (r.file_url) return r.file_url;
    if (IS_TEST_MODE) return '#';
    try {
      const { data } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(r.file_path);
      return data?.publicUrl || '#';
    } catch {
      return '#';
    }
  };

  return (
    <section className="panel" id="tab-reports">
      <div className="box">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>All reports</h2>
          <div className="row" style={{ gap: '8px' }}>
            <a
              className="btn small"
              href="/submit"
              target="_blank"
              rel="noopener"
              title="Opens the submission page in coordinator mode"
            >
              Upload a late report
            </a>
            {onRefresh && (
              <button className="btn ghost small" type="button" onClick={onRefresh}>
                Refresh
              </button>
            )}
            <button
              className="btn ghost small"
              type="button"
              onClick={() => exportReportsToExcel(filteredReports, 'All Reports')}
            >
              Download Excel
            </button>
            <button
              className="btn ghost small"
              type="button"
              onClick={() => exportReportsToPdf(filteredReports, 'All Reports')}
            >
              Download PDF
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="filters" style={{ marginTop: '16px' }}>
          <select
            value={filterStream}
            onChange={(e) => {
              setFilterStream(e.target.value);
              setFilterDept('');
            }}
            aria-label="Filter by Aided or SF"
          >
            <option value="">Aided &amp; SF</option>
            <option value="Aided">Aided</option>
            <option value="SF">SF</option>
          </select>

          <select
            value={filterDept}
            onChange={(e) => setFilterDept(e.target.value)}
            aria-label="Filter by department"
          >
            <option value="">All departments</option>
            {deptNames.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>

          <select
            value={filterQuarter}
            onChange={(e) => setFilterQuarter(e.target.value)}
            aria-label="Filter by quarter"
          >
            <option value="">All quarters</option>
            {QUARTERS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>

          <select
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            aria-label="Filter by month of activity"
          >
            <option value="">All months</option>
            {availableMonths.map((m) => (
              <option key={m} value={m}>
                {formatMonthLabel(m)}
              </option>
            ))}
          </select>

          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            aria-label="Filter by verification status"
          >
            <option value="">Any verification status</option>
            {VERIFICATION_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={filterLate}
            onChange={(e) => setFilterLate(e.target.value)}
            aria-label="Filter by late submission"
          >
            <option value="">On time &amp; late</option>
            <option value="late">Late submissions only</option>
            <option value="ontime">On time only</option>
          </select>

          <select
            value={filterRead}
            onChange={(e) => setFilterRead(e.target.value)}
            aria-label="Filter by read or unread"
          >
            <option value="">Read &amp; unread</option>
            <option value="unread">Unread only</option>
            <option value="read">Read only</option>
          </select>

          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search title, department…"
            style={{ minWidth: '180px' }}
          />
        </div>

        <p className="hint" style={{ margin: '12px 0 6px' }}>
          Change <b>Verification</b> and <b>Remarks</b> right in the table; each change saves on its
          own. <b>Type the remarks first, then change the status</b>: the faculty member gets an email
          with the remarks when the status changes.
        </p>

        {repMsg && (
          <span className={`msg ${repMsg.type}`} role="status">
            {repMsg.text}
          </span>
        )}

        {/* Reports Table */}
        <div className="scroll" style={{ marginTop: '12px' }}>
          {filteredReports.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th className="n">#</th>
                  <th>Department</th>
                  <th>Faculty &amp; Mobile</th>
                  <th>Month</th>
                  <th>Report Title</th>
                  <th>File</th>
                  <th>Verification</th>
                  <th>Remarks</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredReports.map((r, i) => {
                  const lateInfo = getLateInfo(r);
                  return (
                    <tr key={r.id}>
                      <td className="n">{i + 1}</td>
                      <td>
                        <b>{r.dept}</b> <span className="tag">{r.type}</span>
                        {lateInfo.late && (
                          <span
                            className="tag"
                            style={{
                              marginLeft: '4px',
                              background: 'rgba(240,150,145,0.15)',
                              color: 'var(--bad)',
                            }}
                          >
                            Late
                          </span>
                        )}
                      </td>
                      <td>
                        {r.faculty}
                        <div className="hint">{r.mobile || r.email}</div>
                      </td>
                      <td>
                        {formatMonthLabel(r.month)}
                        <div className="hint">{r.quarter}</div>
                      </td>
                      <td style={{ minWidth: '220px' }}>
                        <b>{r.title}</b>
                        {r.iic_activity && <div className="hint">{r.iic_activity}</div>}
                      </td>
                      <td style={{ whiteSpace: 'nowrap' }}>
                        <a
                          href={r.file_url || '#'}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn ghost small"
                          style={{ fontSize: '11px', padding: '3px 8px' }}
                        >
                          {r.file_name || 'Download'}
                        </a>
                      </td>
                      <td>
                        <select
                          className={`vsel v-${
                            r.verification === 'Verified'
                              ? 'ok'
                              : r.verification === 'Rejected'
                              ? 'bad'
                              : 'warn'
                          }`}
                          value={r.verification || 'Pending Verification'}
                          onChange={(e) => handleStatusChange(r, e.target.value)}
                        >
                          <option value="Pending Verification">Pending Verification</option>
                          <option value="Verified">Verified</option>
                          <option value="Returned for Correction">Returned for Correction</option>
                          <option value="Rejected">Rejected</option>
                        </select>
                      </td>
                      <td style={{ minWidth: '180px' }}>
                        <input
                          className="fw-in"
                          defaultValue={r.remarks || ''}
                          onBlur={(e) => handleRemarksBlur(r, e.target.value)}
                          placeholder="Type remarks…"
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="btn ghost small"
                          style={{ color: 'var(--bad)', borderColor: 'rgba(240,150,145,0.3)' }}
                          onClick={() => onDeleteReport(r)}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="empty" style={{ padding: '24px 0' }}>
              No reports match the selected filters.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
