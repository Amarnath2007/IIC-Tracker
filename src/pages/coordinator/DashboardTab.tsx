import React, { useState, useMemo, useEffect } from 'react';
import type { Report, Department, ComplianceItem } from '@/types';
import { FrameworkAnalytics } from '@/components/coordinator/FrameworkAnalytics';

interface DashboardTabProps {
  reports: Report[];
  departments: Department[];
  compliance: Record<string, ComplianceItem>;
  onUpdateCompliance?: (id: string, updates: Partial<ComplianceItem>) => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  reports,
  departments,
  compliance,
  onUpdateCompliance,
}) => {
  const ACAD_START = 8; // September (0-indexed: 8 = Sep)
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const QS = ['Quarter 1', 'Quarter 2', 'Quarter 3', 'Quarter 4'];

  const now = new Date();
  const currentAcademicYear =
    now.getMonth() >= ACAD_START ? now.getFullYear() : now.getFullYear() - 1;

  // Selected filters
  const [selectedYear, setSelectedYear] = useState<number>(currentAcademicYear);
  const [selectedQuarter, setSelectedQuarter] = useState<string>('Quarter 1');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>('');
  const [selectedStream, setSelectedStream] = useState<string>('');
  const [basis, setBasis] = useState<'all' | 'verified'>('all');
  const [rankingPeriod, setRankingPeriod] = useState<'month' | 'quarter' | 'year'>('month');

  // Academic year label e.g., 2026–27
  const yearLabel = `${selectedYear}–${String((selectedYear + 1) % 100).padStart(2, '0')}`;

  // Helper to parse date from report
  const parseReportDate = (r: Report): Date => {
    const m = /^(\d{4})-(\d{2})$/.exec(r.month || '');
    return m ? new Date(+m[1], +m[2] - 1, 15) : new Date(r.created_at || 0);
  };

  const getAcademicYearOfDate = (d: Date) =>
    d.getMonth() >= ACAD_START ? d.getFullYear() : d.getFullYear() - 1;

  // Available academic years from reports + current year
  const availableYears = useMemo(() => {
    const years = new Set<number>([currentAcademicYear, currentAcademicYear - 1]);
    reports.forEach((r) => {
      const d = parseReportDate(r);
      if (!isNaN(d.getTime())) {
        years.add(getAcademicYearOfDate(d));
      }
    });
    return Array.from(years).sort((a, b) => b - a);
  }, [reports, currentAcademicYear]);

  // 12 Months of selected academic year (Sep to Aug)
  const academicMonths = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const mIdx = (ACAD_START + i) % 12;
      const yr = selectedYear + (ACAD_START + i >= 12 ? 1 : 0);
      const key = `${yr}-${String(mIdx + 1).padStart(2, '0')}`;
      return {
        key,
        year: yr,
        monthIndex: mIdx,
        short: MONTHS[mIdx],
        label: `${FULL[mIdx]} ${yr}`,
      };
    });
  }, [selectedYear]);

  // Set default selected month if empty or mismatch
  useEffect(() => {
    if (!selectedMonthKey || !academicMonths.some((m) => m.key === selectedMonthKey)) {
      const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const foundNow = academicMonths.find((m) => m.key === nowKey);
      if (foundNow) {
        setSelectedMonthKey(foundNow.key);
      } else if (academicMonths.length > 0) {
        setSelectedMonthKey(academicMonths[0].key);
      }
    }
  }, [academicMonths, selectedMonthKey]);

  const selectedMonthObj = useMemo(() => {
    return academicMonths.find((m) => m.key === selectedMonthKey) || academicMonths[0];
  }, [academicMonths, selectedMonthKey]);

  // Filter reports based on stream & basis
  const counted = (r: Report) => {
    if (r.submission && r.submission !== 'Submitted') return false;
    return basis === 'verified' ? r.verification === 'Verified' : r.verification !== 'Rejected';
  };

  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (!counted(r)) return false;
      if (selectedStream && r.type !== selectedStream) return false;
      return true;
    });
  }, [reports, basis, selectedStream]);

  // Reports strictly in selected academic year
  const yearReports = useMemo(() => {
    return filteredReports.filter((r) => {
      const d = parseReportDate(r);
      return !isNaN(d.getTime()) && getAcademicYearOfDate(d) === selectedYear;
    });
  }, [filteredReports, selectedYear]);

  // Reports in selected month & quarter
  const monthReports = useMemo(() => {
    return yearReports.filter((r) => r.month === selectedMonthKey);
  }, [yearReports, selectedMonthKey]);

  const quarterReports = useMemo(() => {
    return yearReports.filter((r) => r.quarter === selectedQuarter);
  }, [yearReports, selectedQuarter]);

  // Departments map (Aided / SF)
  const activeDepartmentsMap = useMemo(() => {
    const map = new Map<string, { type: 'Aided' | 'SF'; name: string }>();
    departments
      .filter((d) => !selectedStream || d.type === selectedStream)
      .forEach((d) => map.set(`${d.type}|${d.name}`, { type: d.type, name: d.name }));
    yearReports.forEach((r) => {
      const key = `${r.type}|${r.dept}`;
      if (!map.has(key)) map.set(key, { type: r.type, name: r.dept });
    });
    return map;
  }, [departments, selectedStream, yearReports]);

  // Counts by department
  const countReportsByDept = (list: Report[]) => {
    const map = new Map<string, number>();
    list.forEach((r) => {
      const key = `${r.type}|${r.dept}`;
      map.set(key, (map.get(key) || 0) + 1);
    });
    return map;
  };

  const monthDeptCounts = useMemo(() => countReportsByDept(monthReports), [monthReports]);
  const quarterDeptCounts = useMemo(() => countReportsByDept(quarterReports), [quarterReports]);
  const yearDeptCounts = useMemo(() => countReportsByDept(yearReports), [yearReports]);

  // Last submitted date per department
  const lastSubmittedDateMap = useMemo(() => {
    const map = new Map<string, Date>();
    yearReports.forEach((r) => {
      const key = `${r.type}|${r.dept}`;
      const d = parseReportDate(r);
      if (!map.has(key) || d > map.get(key)!) {
        map.set(key, d);
      }
    });
    return map;
  }, [yearReports]);

  // Active departments in selected month
  const activeDepartmentsThisMonth = useMemo(() => {
    return Array.from(activeDepartmentsMap.keys()).filter((k) => monthDeptCounts.get(k)).length;
  }, [activeDepartmentsMap, monthDeptCounts]);

  // Monthly Bar Chart Data
  const perMonthCounts = useMemo(() => {
    return academicMonths.map((m) => {
      return yearReports.filter((r) => r.month === m.key).length;
    });
  }, [academicMonths, yearReports]);

  const maxMonth = Math.max(1, ...perMonthCounts);

  // Quarterly Bar Chart Data
  const perQuarterCounts = useMemo(() => {
    return QS.map((q) => {
      return yearReports.filter((r) => r.quarter === q).length;
    });
  }, [yearReports]);

  const maxQuarter = Math.max(1, ...perQuarterCounts);

  // Toppers and Low Performers
  const currentPeriodCounts =
    rankingPeriod === 'month'
      ? monthDeptCounts
      : rankingPeriod === 'quarter'
      ? quarterDeptCounts
      : yearDeptCounts;

  const currentPeriodLabel =
    rankingPeriod === 'month'
      ? selectedMonthObj.label
      : rankingPeriod === 'quarter'
      ? `${selectedQuarter}, ${yearLabel}`
      : `IIC year ${yearLabel}`;

  const deptsRankingList = useMemo(() => {
    return Array.from(activeDepartmentsMap.entries()).map(([k, d]) => ({
      key: k,
      ...d,
      m: monthDeptCounts.get(k) || 0,
      q: quarterDeptCounts.get(k) || 0,
      y: yearDeptCounts.get(k) || 0,
      current: currentPeriodCounts.get(k) || 0,
      last: lastSubmittedDateMap.get(k),
    }));
  }, [
    activeDepartmentsMap,
    monthDeptCounts,
    quarterDeptCounts,
    yearDeptCounts,
    currentPeriodCounts,
    lastSubmittedDateMap,
  ]);

  const topPerformers = useMemo(() => {
    return deptsRankingList
      .filter((x) => x.current > 0)
      .sort((a, b) => b.current - a.current || a.name.localeCompare(b.name))
      .slice(0, 5);
  }, [deptsRankingList]);

  const maxTop = Math.max(1, ...(topPerformers.map((x) => x.current) || [1]));

  const lowPerformers = useMemo(() => {
    const topKeys = new Set(topPerformers.map((x) => x.key));
    return deptsRankingList
      .filter((x) => !topKeys.has(x.key))
      .sort((a, b) => a.current - b.current || a.name.localeCompare(b.name));
  }, [deptsRankingList, topPerformers]);

  const lowTop5 = lowPerformers.slice(0, 5);
  const zerosCount = lowPerformers.filter((x) => x.current === 0).length;

  // Ranked table rows
  const rankedRows = useMemo(() => {
    const sorted = [...deptsRankingList].sort(
      (a, b) => b.y - a.y || b.q - a.q || b.m - a.m || a.name.localeCompare(b.name)
    );
    let rank = 0;
    let prev: number | null = null;
    return sorted.map((r, i) => {
      if (prev === null || r.y !== prev) rank = i + 1;
      prev = r.y;
      return { ...r, rank };
    });
  }, [deptsRankingList]);

  const basisWord = basis === 'verified' ? 'verified activities' : 'activities';

  return (
    <section className="panel" id="tab-dash">
      {/* Filters Bar (.dashctl from Screenshot 3) */}
      <div className="dashctl">
        <label>
          Academic year
          <select
            id="db_year"
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
          >
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}–{String((y + 1) % 100).padStart(2, '0')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Month
          <select
            id="db_month"
            value={selectedMonthKey}
            onChange={(e) => setSelectedMonthKey(e.target.value)}
          >
            {academicMonths.map((m) => (
              <option key={m.key} value={m.key}>
                {m.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Quarter
          <select
            id="db_q"
            value={selectedQuarter}
            onChange={(e) => setSelectedQuarter(e.target.value)}
          >
            {QS.map((q) => (
              <option key={q} value={q}>
                {q}
              </option>
            ))}
          </select>
        </label>
        <label>
          Aided / SF
          <select
            id="db_type"
            value={selectedStream}
            onChange={(e) => setSelectedStream(e.target.value)}
          >
            <option value="">Aided &amp; SF</option>
            <option value="Aided">Aided</option>
            <option value="SF">SF</option>
          </select>
        </label>
        <label>
          Count
          <select
            id="db_basis"
            value={basis}
            onChange={(e) => setBasis(e.target.value as 'all' | 'verified')}
            title="Submitted reports excludes rejected ones"
          >
            <option value="all">Submitted reports</option>
            <option value="verified">Verified only</option>
          </select>
        </label>
      </div>

      {/* Header and Subtitle */}
      <div className="dashhead" style={{ marginTop: '16px' }}>
        <h2 id="db_yearlabel">IIC year {yearLabel}</h2>
        <p className="hint" style={{ margin: 0 }}>
          Each submitted report counts as one activity (rejected reports are not counted). Click a
          month or quarter bar to see that period.
        </p>
      </div>

      {/* 4 KPI Tiles (.tiles from Screenshot 3) */}
      <div className="tiles" id="db_tiles" style={{ marginTop: '16px' }}>
        <div className="tile">
          <div className="v">{monthReports.length}</div>
          <div className="k">
            <b>{selectedMonthObj.label}</b>
            <br />
            {basisWord}
          </div>
        </div>
        <div className="tile">
          <div className="v">{quarterReports.length}</div>
          <div className="k">
            <b>
              {selectedQuarter}, {yearLabel}
            </b>
            <br />
            {basisWord}
          </div>
        </div>
        <div className="tile">
          <div className="v">{yearReports.length}</div>
          <div className="k">
            <b>IIC year {yearLabel}</b>
            <br />
            {basisWord}
          </div>
        </div>
        <div className="tile">
          <div className="v">
            {activeDepartmentsThisMonth} / {activeDepartmentsMap.size}
          </div>
          <div className="k">
            <b>{selectedMonthObj.label}</b>
            <br />
            departments active
          </div>
        </div>
      </div>

      {/* Activities by Month & Quarter (.dashgrid from Screenshot 4) */}
      <div className="dashgrid" style={{ marginTop: '20px' }}>
        {/* Activities by Month */}
        <div className="box">
          <h2>Activities by month</h2>
          <p className="hint" style={{ margin: 0 }}>
            By the month of activity on each report. Click a month to select it.
          </p>
          <div className="bars" id="db_months" style={{ marginTop: '16px' }}>
            {academicMonths.map((m, i) => {
              const v = perMonthCounts[i];
              const h = v ? Math.max(4, Math.round((v / maxMonth) * 100)) : 0;
              const sel = m.key === selectedMonthKey;
              return (
                <button
                  key={m.key}
                  type="button"
                  className={`bcol${sel ? ' sel' : ''}`}
                  onClick={() => setSelectedMonthKey(m.key)}
                  aria-label={`${m.label}: ${v} ${basisWord}`}
                  title={`${m.label}: ${v}`}
                >
                  <span className="bval">{v || ''}</span>
                  <span className="btrack">
                    <span className="bfill" style={{ height: `${h}%` }}></span>
                  </span>
                  <span className="blab">{m.short}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Activities by Quarter */}
        <div className="box">
          <h2>Activities by quarter</h2>
          <p className="hint" style={{ margin: 0 }}>
            By the quarter chosen on each report. Click a quarter to select it.
          </p>
          <div className="hbars" id="db_quarters" style={{ marginTop: '16px' }}>
            {QS.map((q, i) => {
              const v = perQuarterCounts[i];
              const w = v ? Math.max(2, Math.round((v / maxQuarter) * 100)) : 0;
              const sel = q === selectedQuarter;
              return (
                <button
                  key={q}
                  type="button"
                  className={`hrow${sel ? ' sel' : ''}`}
                  onClick={() => setSelectedQuarter(q)}
                  aria-label={`${q}: ${v} ${basisWord}`}
                  title={`${q}: ${v}`}
                >
                  <span className="hlab">{q.replace('Quarter ', 'Q')}</span>
                  <span className="htrack">
                    <span className="hfill" style={{ width: `${w}%` }}></span>
                  </span>
                  <span className="hval">{v}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Toppers and Low Performers (Screenshot 5) */}
      <div className="box" style={{ marginTop: '20px' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h2>Toppers and low performers</h2>
            <p className="hint" style={{ margin: '2px 0 0' }} id="db_plabel">
              {currentPeriodLabel}
            </p>
          </div>
          <div className="seg" id="db_period" role="group" aria-label="Period">
            <button
              type="button"
              data-p="month"
              aria-pressed={rankingPeriod === 'month'}
              onClick={() => setRankingPeriod('month')}
            >
              Month
            </button>
            <button
              type="button"
              data-p="quarter"
              aria-pressed={rankingPeriod === 'quarter'}
              onClick={() => setRankingPeriod('quarter')}
            >
              Quarter
            </button>
            <button
              type="button"
              data-p="year"
              aria-pressed={rankingPeriod === 'year'}
              onClick={() => setRankingPeriod('year')}
            >
              Year
            </button>
          </div>
        </div>

        <div className="dashgrid" style={{ marginTop: '18px' }}>
          {/* Top Performers */}
          <div>
            <h3>Top performers</h3>
            <ol className="lead" id="db_top">
              {topPerformers.length > 0 ? (
                topPerformers.map((x, i) => (
                  <li key={x.key} className="top">
                    <span className="rk">{i + 1}</span>
                    <span className="who">
                      <b>{x.name}</b> <span className="tag">{x.type}</span>
                      <span className="mini">
                        <span
                          style={{
                            width: `${x.current ? Math.max(3, (x.current / maxTop) * 100) : 0}%`,
                          }}
                        />
                      </span>
                    </span>
                    <span className="cnt">{x.current}</span>
                  </li>
                ))
              ) : (
                <li className="none">No activities in {currentPeriodLabel} yet.</li>
              )}
            </ol>
          </div>

          {/* Low Performers */}
          <div>
            <h3>Low performers</h3>
            <ol className="lead" id="db_low">
              {lowTop5.length > 0 ? (
                <>
                  {lowTop5.map((x, i) => (
                    <li key={x.key} className={x.current ? 'low' : 'zero'}>
                      <span className="rk">{i + 1}</span>
                      <span className="who">
                        <b>{x.name}</b> <span className="tag">{x.type}</span>
                      </span>
                      <span className="cnt">{x.current}</span>
                    </li>
                  ))}
                  {zerosCount > lowTop5.filter((x) => !x.current).length && (
                    <li className="none" style={{ marginTop: '8px' }}>
                      + {zerosCount - lowTop5.filter((x) => !x.current).length} more department(s) with
                      no activities. See the ranking below.
                    </li>
                  )}
                </>
              ) : (
                <li className="none">No departments on record yet.</li>
              )}
            </ol>
          </div>
        </div>
      </div>

      {/* Department Ranking Table (Screenshot 6) */}
      <div className="box" style={{ marginTop: '20px' }}>
        <h2>Department ranking</h2>
        <p className="hint" style={{ margin: 0 }}>
          Ranked by activities in the IIC year. Departments with the same count share a rank.
        </p>
        <div className="scroll" id="db_rank" style={{ marginTop: '16px' }}>
          {rankedRows.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th className="n">Rank</th>
                  <th>Aided/SF</th>
                  <th>Department</th>
                  <th className="n">
                    {selectedMonthObj.short} {selectedMonthObj.year}
                  </th>
                  <th className="n">{selectedQuarter.replace('Quarter ', 'Q')}</th>
                  <th className="n">{yearLabel}</th>
                  <th>Last submitted</th>
                  <th>This month</th>
                </tr>
              </thead>
              <tbody>
                {rankedRows.map((r) => (
                  <tr key={r.key}>
                    <td className="n">
                      <b>{r.y ? r.rank : '—'}</b>
                    </td>
                    <td>
                      <span className="tag">{r.type}</span>
                    </td>
                    <td>{r.name}</td>
                    <td className="n">{r.m}</td>
                    <td className="n">{r.q}</td>
                    <td className="n">
                      <b>{r.y}</b>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {r.last
                        ? r.last.toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })
                        : '—'}
                    </td>
                    <td>
                      {r.m ? (
                        <span className="pill p-ok">Active</span>
                      ) : (
                        <span className="pill p-bad">No activity</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty">Add departments in Departments &amp; faculty to see the ranking.</div>
          )}
        </div>
      </div>

      {/* All 5 Framework Analytics Sections (Screenshots 7–11) */}
      <FrameworkAnalytics
        reports={reports}
        departments={departments}
        compliance={compliance}
        selectedYear={selectedYear}
        selectedStream={selectedStream}
        basis={basis}
        onUpdateCompliance={onUpdateCompliance}
      />
    </section>
  );
};
