import React, { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  Download,
  Search,
  ChevronDown,
  ChevronRight,
  Layers,
  Building2,
  Table as TableIcon
} from 'lucide-react';
import type { Report, Department } from '@/types';
import { StreamBadge, StatusBadge } from '@/components/common/Badge';
import { QUARTERS, formatShortQuarter, formatMonthLabel } from '@/utils/common';
import { computeCategorySummary, CategorySummaryRow } from '@/utils/categories';
import { exportSummaryToExcel, exportSummaryToPdf } from '@/utils/export';

interface SummaryTabProps {
  reports: Report[];
  departments: Department[];
}

export const SummaryTab: React.FC<SummaryTabProps> = ({ reports, departments }) => {
  const [subView, setSubView] = useState<'departments' | 'activities'>('departments');
  const [catSearch, setCatSearch] = useState('');
  const [expandedCat, setExpandedCat] = useState<string | null>(null);

  // Department-wise matrix data
  const { summaryRows, totalsRow } = useMemo(() => {
    const validReports = reports.filter(
      (r) => r.submission === 'Submitted' && r.verification !== 'Rejected'
    );

    // Collect all departments (on record + any with reports)
    const deptMap = new Map<string, { type: 'Aided' | 'SF'; name: string }>();
    departments.forEach((d) => deptMap.set(`${d.type}|${d.name}`, { type: d.type, name: d.name }));
    validReports.forEach((r) => {
      const k = `${r.type}|${r.dept}`;
      if (!deptMap.has(k)) deptMap.set(k, { type: r.type, name: r.dept });
    });

    const sortedDepts = Array.from(deptMap.values()).sort(
      (a, b) => a.type.localeCompare(b.type) || a.name.localeCompare(b.name)
    );

    let gQ1 = 0, gQ2 = 0, gQ3 = 0, gQ4 = 0, gTotal = 0;

    const rows: Array<[number, string, string, number, number, number, number, number]> =
      sortedDepts.map((d, idx) => {
        const dReps = validReports.filter((r) => r.type === d.type && r.dept === d.name);
        const q1 = dReps.filter((r) => r.quarter === 'Quarter 1').length;
        const q2 = dReps.filter((r) => r.quarter === 'Quarter 2').length;
        const q3 = dReps.filter((r) => r.quarter === 'Quarter 3').length;
        const q4 = dReps.filter((r) => r.quarter === 'Quarter 4').length;
        const total = q1 + q2 + q3 + q4;

        gQ1 += q1;
        gQ2 += q2;
        gQ3 += q3;
        gQ4 += q4;
        gTotal += total;

        return [idx + 1, d.type, d.name, q1, q2, q3, q4, total];
      });

    const totalRow: [string, string, string, number, number, number, number, number] = [
      '',
      'All',
      'Grand Total',
      gQ1,
      gQ2,
      gQ3,
      gQ4,
      gTotal,
    ];

    return { summaryRows: rows, totalsRow: totalRow };
  }, [reports, departments]);

  // Activity theme categorization data
  const { rows: activityRows, totalReports: totalValid } = useMemo(() => {
    return computeCategorySummary(reports, catSearch);
  }, [reports, catSearch]);

  return (
    <div className="space-y-6">
      {/* View Switcher and Export Buttons */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DFEAE2] shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
        {/* Toggle Buttons */}
        <div className="flex items-center rounded-xl p-1 bg-[#F5F9F6] border border-[#DFEAE2] text-xs font-semibold w-full sm:w-auto">
          <button
            type="button"
            onClick={() => setSubView('departments')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all ${
              subView === 'departments'
                ? 'bg-[#145A42] text-white shadow-xs'
                : 'text-[#64756B] hover:text-[#145A42]'
            }`}
          >
            <Building2 className="w-4 h-4" />
            <span>Department Matrix</span>
          </button>
          <button
            type="button"
            onClick={() => setSubView('activities')}
            className={`flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg transition-all ${
              subView === 'activities'
                ? 'bg-[#145A42] text-white shadow-xs'
                : 'text-[#64756B] hover:text-[#145A42]'
            }`}
          >
            <Layers className="w-4 h-4" />
            <span>Activity Themes Breakdown</span>
          </button>
        </div>

        {/* Action Buttons */}
        {subView === 'departments' && (
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={() => exportSummaryToExcel(summaryRows, totalsRow)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#145A42] bg-[#DDF3E8] hover:bg-[#BCE5D2] border border-[#BCE5D2] transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4 text-[#198754]" />
              <span>Export Matrix (Excel)</span>
            </button>
            <button
              type="button"
              onClick={() => exportSummaryToPdf(summaryRows, totalsRow)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-[#DC2626] bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
            >
              <Download className="w-4 h-4 text-[#DC2626]" />
              <span>Export Matrix (PDF)</span>
            </button>
          </div>
        )}
      </div>

      {/* Sub-view 1: Department Matrix */}
      {subView === 'departments' && (
        <div className="bg-white rounded-2xl border border-[#DFEAE2] shadow-xs overflow-hidden">
          <div className="p-5 border-b border-[#DFEAE2]">
            <h3 className="text-base font-bold text-[#145A42]">
              Department-wise Submitted Reports Matrix
            </h3>
            <p className="text-xs text-[#64756B] mt-0.5">
              Counts all reports marked Submitted (excluding rejected submissions).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#DFEAE2] bg-[#F5F9F6] text-[#64756B] font-semibold whitespace-nowrap">
                  <th className="py-2.5 px-3 text-center">#</th>
                  <th className="py-2.5 px-3">Stream</th>
                  <th className="py-2.5 px-3">Department</th>
                  <th className="py-2.5 px-3 text-center">Q1</th>
                  <th className="py-2.5 px-3 text-center">Q2</th>
                  <th className="py-2.5 px-3 text-center">Q3</th>
                  <th className="py-2.5 px-3 text-center">Q4</th>
                  <th className="py-2.5 px-3 text-center font-bold text-[#145A42]">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DFEAE2]">
                {summaryRows.map((r) => (
                  <tr key={`${r[1]}-${r[2]}`} className="hover:bg-[#F5F9F6] transition-colors">
                    <td className="py-2.5 px-3 text-center text-[#64756B] font-bold">{r[0]}</td>
                    <td className="py-2.5 px-3">
                      <StreamBadge type={r[1]} />
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-[#1C3027]">{r[2]}</td>
                    <td className="py-2.5 px-3 text-center font-medium text-[#1C3027]">{r[3]}</td>
                    <td className="py-2.5 px-3 text-center font-medium text-[#1C3027]">{r[4]}</td>
                    <td className="py-2.5 px-3 text-center font-medium text-[#1C3027]">{r[5]}</td>
                    <td className="py-2.5 px-3 text-center font-medium text-[#1C3027]">{r[6]}</td>
                    <td className="py-2.5 px-3 text-center font-bold text-[#145A42] bg-[#F5F9F6]">
                      {r[7]}
                    </td>
                  </tr>
                ))}
              </tbody>
              {/* Grand Total Footer */}
              <tfoot>
                <tr className="bg-[#DDF3E8]/80 font-bold text-xs text-[#145A42] border-t-2 border-[#BCE5D2]">
                  <td colSpan={3} className="py-3 px-4 uppercase tracking-wider text-right font-black">
                    Grand Total
                  </td>
                  <td className="py-3 px-3 text-center">{totalsRow[3]}</td>
                  <td className="py-3 px-3 text-center">{totalsRow[4]}</td>
                  <td className="py-3 px-3 text-center">{totalsRow[5]}</td>
                  <td className="py-3 px-3 text-center">{totalsRow[6]}</td>
                  <td className="py-3 px-3 text-center text-sm font-black bg-[#DDF3E8] text-[#145A42]">
                    {totalsRow[7]}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}

      {/* Sub-view 2: Activity Themes Breakdown */}
      {subView === 'activities' && (
        <div className="space-y-4">
          {/* Search Keywords */}
          <div className="bg-white rounded-2xl p-4 border border-[#DFEAE2] shadow-xs flex items-center gap-3">
            <Search className="w-4 h-4 text-[#64756B]" />
            <input
              type="text"
              value={catSearch}
              onChange={(e) => setCatSearch(e.target.value)}
              placeholder="Filter by keyword (e.g. ideation, hackathon, patent, women)..."
              className="w-full text-xs border-none bg-transparent focus:outline-none text-[#1C3027]"
            />
          </div>

          <div className="bg-white rounded-2xl border border-[#DFEAE2] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#DFEAE2]">
              <h3 className="text-base font-bold text-[#145A42]">
                Reports by IIC Activity Theme
              </h3>
              <p className="text-xs text-[#64756B] mt-0.5">
                Each report is classified under one theme from words in its title. Click a theme to see the individual reports.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-[#DFEAE2] bg-[#F5F9F6] text-[#64756B] font-semibold whitespace-nowrap">
                    <th className="py-2.5 px-3">Activity Theme</th>
                    <th className="py-2.5 px-3 text-center">Q1</th>
                    <th className="py-2.5 px-3 text-center">Q2</th>
                    <th className="py-2.5 px-3 text-center">Q3</th>
                    <th className="py-2.5 px-3 text-center">Q4</th>
                    <th className="py-2.5 px-3 text-center font-bold text-[#145A42]">Total Reports</th>
                    <th className="py-2.5 px-3 text-center">Departments</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DFEAE2]">
                  {activityRows.map((cat) => {
                    const isExpanded = expandedCat === cat.name;

                    return (
                      <React.Fragment key={cat.name}>
                        <tr
                          onClick={() => setExpandedCat(isExpanded ? null : cat.name)}
                          className={`hover:bg-[#F5F9F6] cursor-pointer transition-colors ${
                            isExpanded ? 'bg-[#DDF3E8]/40' : ''
                          }`}
                        >
                          <td className="py-3 px-3 font-semibold text-[#145A42] flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-[#198754] shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-[#64756B] shrink-0" />
                            )}
                            <span>{cat.name}</span>
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#1C3027]">
                            {cat.qCounts[0]}
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#1C3027]">
                            {cat.qCounts[1]}
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#1C3027]">
                            {cat.qCounts[2]}
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#1C3027]">
                            {cat.qCounts[3]}
                          </td>
                          <td className="py-3 px-3 text-center font-bold text-[#145A42] bg-[#F5F9F6]">
                            {cat.totalCount}
                          </td>
                          <td className="py-3 px-3 text-center font-medium text-[#64756B]">
                            {cat.deptCount}
                          </td>
                        </tr>

                        {/* Expanded details: list of reports */}
                        {isExpanded && (
                          <tr className="bg-[#F5F9F6]">
                            <td colSpan={7} className="p-4">
                              <div className="bg-white rounded-xl p-4 border border-[#DFEAE2] space-y-2">
                                <h4 className="text-xs font-bold text-[#145A42] mb-2">
                                  Reports under “{cat.name}” ({cat.list.length})
                                </h4>

                                {cat.list.length === 0 ? (
                                  <p className="text-[11px] text-[#64756B]">No reports yet.</p>
                                ) : (
                                  <div className="space-y-2">
                                    {cat.list.map((r) => (
                                      <div
                                        key={r.id}
                                        className="p-2.5 rounded-lg border border-[#DFEAE2] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:border-[#BCE5D2] transition-colors"
                                      >
                                        <div className="space-y-0.5">
                                          <div className="flex items-center gap-2">
                                            <StreamBadge type={r.type} />
                                            <span className="font-semibold text-[#145A42]">
                                              {r.dept}
                                            </span>
                                            <span className="text-[#64756B] text-[11px]">
                                              · {formatShortQuarter(r.quarter)} ·{' '}
                                              {formatMonthLabel(r.month)}
                                            </span>
                                          </div>
                                          <p className="font-medium text-[#1C3027]">{r.title}</p>
                                        </div>
                                        <div className="flex items-center gap-2 shrink-0">
                                          <StatusBadge status={r.verification} />
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
