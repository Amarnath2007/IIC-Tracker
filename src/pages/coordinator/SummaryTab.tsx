import React, { useState, useMemo } from 'react';
import type { Report, Department } from '@/types';
import { computeCategorySummary, type CategorySummaryRow } from '@/utils/categories';
import { exportSummaryToExcel, exportSummaryToPdf } from '@/utils/export';

interface SummaryTabProps {
  reports: Report[];
  departments: Department[];
  onUpdateReport?: (id: string, updates: Partial<Report>) => Promise<void>;
  onDeleteReport?: (report: Report) => Promise<void>;
}

export const SummaryTab: React.FC<SummaryTabProps> = ({ reports, departments }) => {
  const [catSearch, setCatSearch] = useState('');
  const [hideZero, setHideZero] = useState(false);

  // Department-wise matrix data
  const { summaryRows, tupleRows, totalsRow, totalTuple } = useMemo(() => {
    const validReports = reports.filter(
      (r) => r.submission === 'Submitted' && r.verification !== 'Rejected'
    );

    const deptMap = new Map<string, { type: 'Aided' | 'SF'; name: string }>();
    departments.forEach((d) => deptMap.set(`${d.type}|${d.name}`, { type: d.type, name: d.name }));
    validReports.forEach((r) => {
      const k = `${r.type}|${r.dept}`;
      if (!deptMap.has(k)) deptMap.set(k, { type: r.type, name: r.dept });
    });

    const sortedDepts = Array.from(deptMap.values()).sort(
      (a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name)
    );

    let gQ1 = 0, gQ2 = 0, gQ3 = 0, gQ4 = 0, gTotal = 0, gVer = 0;

    const rows = sortedDepts.map((d, idx) => {
      const dReps = validReports.filter((r) => r.type === d.type && r.dept === d.name);
      const q1 = dReps.filter((r) => r.quarter === 'Quarter 1').length;
      const q2 = dReps.filter((r) => r.quarter === 'Quarter 2').length;
      const q3 = dReps.filter((r) => r.quarter === 'Quarter 3').length;
      const q4 = dReps.filter((r) => r.quarter === 'Quarter 4').length;
      const total = q1 + q2 + q3 + q4;
      const verified = dReps.filter((r) => r.verification === 'Verified').length;

      gQ1 += q1;
      gQ2 += q2;
      gQ3 += q3;
      gQ4 += q4;
      gTotal += total;
      gVer += verified;

      return {
        idx: idx + 1,
        type: d.type,
        name: d.name,
        q1,
        q2,
        q3,
        q4,
        total,
        verified,
      };
    });

    const tuples: Array<[number, string, string, number, number, number, number, number]> = rows.map((r) => [
      r.idx,
      r.type,
      r.name,
      r.q1,
      r.q2,
      r.q3,
      r.q4,
      r.total,
    ]);

    const totalTup: [string, string, string, number, number, number, number, number] = [
      'Total',
      '',
      'All Departments',
      gQ1,
      gQ2,
      gQ3,
      gQ4,
      gTotal,
    ];

    return {
      summaryRows: rows,
      tupleRows: tuples,
      totalsRow: { gQ1, gQ2, gQ3, gQ4, gTotal, gVer },
      totalTuple: totalTup,
    };
  }, [reports, departments]);

  // Activity type category summary
  const catSummary = useMemo(() => {
    const validReports = reports.filter(
      (r) => r.submission === 'Submitted' && r.verification !== 'Rejected'
    );
    const { rows } = computeCategorySummary(validReports, catSearch);

    return rows.filter((cat: CategorySummaryRow) => {
      if (hideZero && cat.totalCount === 0) return false;
      return true;
    });
  }, [reports, hideZero, catSearch]);

  return (
    <section className="panel" id="tab-summary">
      {/* 1. Department-wise Summary Box */}
      <div className="box" style={{ marginBottom: '24px' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Department-wise submitted reports</h2>
          <div className="row" style={{ gap: '8px' }}>
            <button
              className="btn ghost small"
              type="button"
              id="xlsxSummary"
              onClick={() => exportSummaryToExcel(tupleRows, totalTuple)}
            >
              Download Excel
            </button>
            <button
              className="btn ghost small"
              type="button"
              id="pdfSummary"
              onClick={() => exportSummaryToPdf(tupleRows, totalTuple)}
            >
              Download PDF
            </button>
          </div>
        </div>
        <p className="hint" style={{ margin: '8px 0 16px' }}>
          Counts reports marked <b>Submitted</b>, by quarter. The last two columns show how many of
          those are verified.
        </p>
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th className="n">#</th>
                <th>Stream</th>
                <th>Department</th>
                <th className="n">Q1</th>
                <th className="n">Q2</th>
                <th className="n">Q3</th>
                <th className="n">Q4</th>
                <th className="n">Total</th>
                <th className="n">Verified</th>
              </tr>
            </thead>
            <tbody>
              {summaryRows.map((r) => (
                <tr key={`${r.type}-${r.name}`}>
                  <td className="n">{r.idx}</td>
                  <td>
                    <span className="tag">{r.type}</span>
                  </td>
                  <td>{r.name}</td>
                  <td className="n">{r.q1}</td>
                  <td className="n">{r.q2}</td>
                  <td className="n">{r.q3}</td>
                  <td className="n">{r.q4}</td>
                  <td className="n">
                    <b>{r.total}</b>
                  </td>
                  <td className="n" style={{ color: r.verified > 0 ? 'var(--ok)' : 'var(--muted)' }}>
                    {r.verified}
                  </td>
                </tr>
              ))}
              {/* Totals Row */}
              <tr className="fw-group" style={{ fontWeight: 700 }}>
                <td colSpan={3}>Total across all departments</td>
                <td className="n">{totalsRow.gQ1}</td>
                <td className="n">{totalsRow.gQ2}</td>
                <td className="n">{totalsRow.gQ3}</td>
                <td className="n">{totalsRow.gQ4}</td>
                <td className="n">
                  <b>{totalsRow.gTotal}</b>
                </td>
                <td className="n" style={{ color: 'var(--ok)' }}>
                  {totalsRow.gVer}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* 2. Reports by Activity Type Box */}
      <div className="box">
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Reports by activity type</h2>
        </div>
        <p className="hint" style={{ margin: '8px 0 12px' }}>
          Each report is placed under an IIC activity type from its category and title keywords.
        </p>
        <div className="row" style={{ gap: '16px', alignItems: 'center', marginBottom: '14px' }}>
          <input
            id="cat_search"
            type="search"
            maxLength={80}
            placeholder="Search keywords, e.g. design thinking, hackathon…"
            value={catSearch}
            onChange={(e) => setCatSearch(e.target.value)}
            style={{ maxWidth: '340px' }}
          />
          <label className="checkrow" style={{ fontWeight: 500, fontSize: '13px' }}>
            <input
              id="cat_hideZero"
              type="checkbox"
              checked={hideZero}
              onChange={(e) => setHideZero(e.target.checked)}
            />{' '}
            Hide types with no reports
          </label>
        </div>

        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Activity Type / Category</th>
                <th className="n">Q1</th>
                <th className="n">Q2</th>
                <th className="n">Q3</th>
                <th className="n">Q4</th>
                <th className="n">Total</th>
              </tr>
            </thead>
            <tbody>
              {catSummary.map((c: CategorySummaryRow) => (
                <tr key={c.name}>
                  <td>
                    <b>{c.name}</b>
                    <div className="hint">{c.deptCount} department(s) active</div>
                  </td>
                  <td className="n">{c.qCounts[0]}</td>
                  <td className="n">{c.qCounts[1]}</td>
                  <td className="n">{c.qCounts[2]}</td>
                  <td className="n">{c.qCounts[3]}</td>
                  <td className="n">
                    <b>{c.totalCount}</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
