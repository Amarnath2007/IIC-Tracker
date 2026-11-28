import React, { useState, useMemo, useEffect } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import {
  TrendingUp,
  Award,
  AlertTriangle,
  Building2,
  Calendar,
  CheckCircle2,
  Target,
  Sparkles,
} from 'lucide-react';
import type { Report, Department, ComplianceItem } from '@/types';
import { StreamBadge } from '@/components/common/Badge';
import {
  QUARTERS,
  FULL_MONTHS,
  SHORT_MONTHS,
  formatDate,
  formatShortQuarter,
  formatMonthLabel,
  getQuarterForMonthKey,
} from '@/utils/common';
import { NIRF_PARAMETERS } from '@/utils/framework';

interface DashboardTabProps {
  reports: Report[];
  departments: Department[];
  compliance: Record<string, ComplianceItem>;
  onSaveCompliance?: (id: string, count: number, target: string, notes: string) => Promise<void>;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  reports,
  departments,
  compliance,
}) => {
  const ACAD_START = 8; // September (0-indexed: 8 = Sep)
  const now = new Date();
  const currentAcademicYear =
    now.getMonth() >= ACAD_START ? now.getFullYear() : now.getFullYear() - 1;

  // Filters
  const [selectedYear, setSelectedYear] = useState<number>(currentAcademicYear);
  const [selectedQuarter, setSelectedQuarter] = useState<string>('Quarter 1');
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(() => {
    const m = String(now.getMonth() + 1).padStart(2, '0');
    return `${now.getFullYear()}-${m}`;
  });
  const [selectedStream, setSelectedStream] = useState<string>('');
  const [basis, setBasis] = useState<'all' | 'verified'>('all');
  const [rankingPeriod, setRankingPeriod] = useState<'month' | 'quarter' | 'year'>('month');

  // Academic year label e.g., 2026–27
  const formatAcademicYear = (y: number) => `${y}–${String((y + 1) % 100).padStart(2, '0')}`;

  // Date parser from report
  const parseReportDate = (r: Report): Date => {
    const match = /^(\d{4})-(\d{2})$/.exec(r.month || '');
    return match
      ? new Date(parseInt(match[1], 10), parseInt(match[2], 10) - 1, 15)
      : new Date(r.created_at || 0);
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

  // Count of reports per academic year for dropdown indicator
  const reportsCountByYear = useMemo(() => {
    const map = new Map<number, number>();
    reports.forEach((r) => {
      const d = parseReportDate(r);
      if (!isNaN(d.getTime())) {
        const yr = getAcademicYearOfDate(d);
        map.set(yr, (map.get(yr) || 0) + 1);
      }
    });
    return map;
  }, [reports]);

  // Auto-detect and switch to academic year and month that contains reports on data load if current year has 0 reports
  useEffect(() => {
    if (reports && reports.length > 0) {
      const reportsInCurrentYear = reports.filter((r) => {
        const d = parseReportDate(r);
        return !isNaN(d.getTime()) && getAcademicYearOfDate(d) === selectedYear;
      });

      if (reportsInCurrentYear.length === 0) {
        // Find most recently submitted report
        const sorted = [...reports].sort(
          (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        );
        const latest = sorted[0];
        const d = parseReportDate(latest);
        if (!isNaN(d.getTime())) {
          const yr = getAcademicYearOfDate(d);
          setSelectedYear(yr);
          if (latest.month) {
            setSelectedMonthKey(latest.month);
            const q = getQuarterForMonthKey(latest.month);
            if (q) setSelectedQuarter(q);
          }
        }
      }
    }
  }, [reports]);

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
        short: SHORT_MONTHS[mIdx],
        label: `${FULL_MONTHS[mIdx]} ${yr}`,
      };
    });
  }, [selectedYear]);

  // Handle month change and sync quarter automatically
  const handleMonthChange = (mKey: string) => {
    setSelectedMonthKey(mKey);
    const q = getQuarterForMonthKey(mKey);
    if (q) setSelectedQuarter(q);
  };

  // Handle quarter change and set to first month of that quarter
  const handleQuarterChange = (qVal: string) => {
    setSelectedQuarter(qVal);
    const qNum = parseInt(qVal.slice(-1), 10);
    if (qNum && !isNaN(qNum)) {
      const targetMIdx = (ACAD_START + (qNum - 1) * 3) % 12;
      const targetMonth = academicMonths.find((m) => m.monthIndex === targetMIdx);
      if (targetMonth) {
        setSelectedMonthKey(targetMonth.key);
      }
    }
  };

  // Set default selected month if empty or mismatch
  useEffect(() => {
    if (!selectedMonthKey || !academicMonths.some((m) => m.key === selectedMonthKey)) {
      // 1. Check if any report in this academic year has a month
      const reportsInYear = reports.filter((r) => {
        const d = parseReportDate(r);
        return !isNaN(d.getTime()) && getAcademicYearOfDate(d) === selectedYear;
      });

      if (reportsInYear.length > 0) {
        // Find latest month with reports
        const sorted = [...reportsInYear].sort(
          (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
        );
        const matchMonth = academicMonths.find((m) => m.key === sorted[0].month);
        if (matchMonth) {
          setSelectedMonthKey(matchMonth.key);
          const q = getQuarterForMonthKey(matchMonth.key);
          if (q) setSelectedQuarter(q);
          return;
        }
      }

      // 2. Otherwise try current calendar month
      const nowKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const foundNow = academicMonths.find((m) => m.key === nowKey);
      if (foundNow) {
        setSelectedMonthKey(foundNow.key);
        const q = getQuarterForMonthKey(foundNow.key);
        if (q) setSelectedQuarter(q);
        return;
      }

      // 3. Fallback to first month of selected year
      if (academicMonths.length > 0) {
        setSelectedMonthKey(academicMonths[0].key);
        const q = getQuarterForMonthKey(academicMonths[0].key);
        if (q) setSelectedQuarter(q);
      }
    }
  }, [academicMonths, selectedMonthKey, reports, selectedYear]);

  // Filter reports based on stream & basis
  const filteredReports = useMemo(() => {
    return reports.filter((r) => {
      if (r.submission && r.submission !== 'Submitted') return false;
      if (basis === 'verified' && r.verification !== 'Verified') return false;
      if (r.verification === 'Rejected') return false;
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
      const d = new Date(r.created_at);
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
  const monthlyChartData = useMemo(() => {
    return academicMonths.map((m) => {
      const count = yearReports.filter((r) => r.month === m.key).length;
      return {
        month: m.short,
        full: m.label,
        key: m.key,
        count,
        isActive: m.key === selectedMonthKey,
      };
    });
  }, [academicMonths, yearReports, selectedMonthKey]);

  // Quarterly Bar Chart Data
  const quarterlyChartData = useMemo(() => {
    return QUARTERS.map((q) => {
      const count = yearReports.filter((r) => r.quarter === q).length;
      return {
        quarter: q.replace('Quarter ', 'Q'),
        fullName: q,
        count,
        isActive: q === selectedQuarter,
      };
    });
  }, [yearReports, selectedQuarter]);

  // Top Performers and Low Performers based on rankingPeriod
  const periodDeptCounts =
    rankingPeriod === 'month'
      ? monthDeptCounts
      : rankingPeriod === 'quarter'
      ? quarterDeptCounts
      : yearDeptCounts;

  const departmentRankingList = useMemo(() => {
    return Array.from(activeDepartmentsMap.entries())
      .map(([key, d]) => ({
        key,
        type: d.type,
        name: d.name,
        monthCount: monthDeptCounts.get(key) || 0,
        quarterCount: quarterDeptCounts.get(key) || 0,
        yearCount: yearDeptCounts.get(key) || 0,
        currentPeriodCount: periodDeptCounts.get(key) || 0,
        lastSubmitted: lastSubmittedDateMap.get(key),
      }))
      .sort(
        (a, b) =>
          b.yearCount - a.yearCount ||
          b.quarterCount - a.quarterCount ||
          b.monthCount - a.monthCount ||
          a.name.localeCompare(b.name)
      );
  }, [
    activeDepartmentsMap,
    monthDeptCounts,
    quarterDeptCounts,
    yearDeptCounts,
    periodDeptCounts,
    lastSubmittedDateMap,
  ]);

  const topPerformers = useMemo(() => {
    return [...departmentRankingList]
      .filter((x) => x.currentPeriodCount > 0)
      .sort((a, b) => b.currentPeriodCount - a.currentPeriodCount)
      .slice(0, 5);
  }, [departmentRankingList]);

  const maxTopCount = Math.max(1, ...(topPerformers.map((x) => x.currentPeriodCount) || [1]));

  const lowPerformers = useMemo(() => {
    const topKeys = new Set(topPerformers.map((x) => x.key));
    return [...departmentRankingList]
      .filter((x) => !topKeys.has(x.key))
      .sort((a, b) => a.currentPeriodCount - b.currentPeriodCount)
      .slice(0, 5);
  }, [departmentRankingList, topPerformers]);

  return (
    <div className="space-y-6">
      {/* Title Banner */}
      <div className="flex items-center justify-between">
        <h2 className="text-xl sm:text-2xl font-bold text-[#1C3027] tracking-tight">
          Coordinator Dashboard
        </h2>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-[#DFEAE2] shadow-xs flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Year Filter */}
          <div>
            <label className="block text-[11px] font-bold text-[#64756B] uppercase mb-1">
              Academic Year
            </label>
            <select
              value={selectedYear}
              onChange={(e) => {
                const yr = Number(e.target.value);
                setSelectedYear(yr);
                const reportsInYr = reports.filter((r) => {
                  const d = parseReportDate(r);
                  return !isNaN(d.getTime()) && getAcademicYearOfDate(d) === yr;
                });
                if (reportsInYr.length > 0) {
                  const sorted = [...reportsInYr].sort(
                    (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
                  );
                  if (sorted[0].month) {
                    setSelectedMonthKey(sorted[0].month);
                    const q = getQuarterForMonthKey(sorted[0].month);
                    if (q) setSelectedQuarter(q);
                  }
                }
              }}
              className="text-xs font-semibold border border-[#DFEAE2] rounded-xl px-3 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42]"
            >
              {availableYears.map((y) => {
                const count = reportsCountByYear.get(y) || 0;
                return (
                  <option key={y} value={y}>
                    IIC Year {formatAcademicYear(y)} {count > 0 ? `(${count} ${count === 1 ? 'report' : 'reports'})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          {/* Month Filter */}
          <div>
            <label className="block text-[11px] font-bold text-[#64756B] uppercase mb-1">
              Month
            </label>
            <select
              value={selectedMonthKey}
              onChange={(e) => handleMonthChange(e.target.value)}
              className="text-xs font-semibold border border-[#DFEAE2] rounded-xl px-3 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42]"
            >
              {academicMonths.map((m) => (
                <option key={m.key} value={m.key}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          {/* Quarter Filter */}
          <div>
            <label className="block text-[11px] font-bold text-[#64756B] uppercase mb-1">
              Quarter
            </label>
            <select
              value={selectedQuarter}
              onChange={(e) => handleQuarterChange(e.target.value)}
              className="text-xs font-semibold border border-[#DFEAE2] rounded-xl px-3 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42]"
            >
              {QUARTERS.map((q) => (
                <option key={q} value={q}>
                  {q}
                </option>
              ))}
            </select>
          </div>

          {/* Stream Filter */}
          <div>
            <label className="block text-[11px] font-bold text-[#64756B] uppercase mb-1">
              Stream
            </label>
            <select
              value={selectedStream}
              onChange={(e) => setSelectedStream(e.target.value)}
              className="text-xs font-semibold border border-[#DFEAE2] rounded-xl px-3 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42]"
            >
              <option value="">Aided &amp; SF</option>
              <option value="Aided">Aided only</option>
              <option value="SF">SF only</option>
            </select>
          </div>

          {/* Basis Filter */}
          <div>
            <label className="block text-[11px] font-bold text-[#64756B] uppercase mb-1">
              Count Basis
            </label>
            <select
              value={basis}
              onChange={(e) => setBasis(e.target.value as 'all' | 'verified')}
              className="text-xs font-semibold border border-[#DFEAE2] rounded-xl px-3 py-2 bg-white text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42]"
            >
              <option value="all">Submitted reports</option>
              <option value="verified">Verified only</option>
            </select>
          </div>
        </div>

        <div className="text-right">
          <span className="text-xs text-[#64756B]">Current view:</span>
          <p className="text-sm font-bold text-[#145A42]">
            {formatMonthLabel(selectedMonthKey)} · {selectedQuarter}
          </p>
        </div>
      </div>

      {/* Helpful alert if the currently selected academic year has 0 reports, but other academic years have submissions */}
      {yearReports.length === 0 && reports.length > 0 && (
        <div className="bg-[#DDF3E8] border border-[#BCE5D2] rounded-2xl p-4 text-xs text-[#145A42] flex flex-wrap items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#198754] shrink-0" />
            <span>
              No submissions found for <strong>IIC Year {formatAcademicYear(selectedYear)}</strong> in the current view. 
              {reports.length === 1 ? ' 1 report is recorded' : ` ${reports.length} reports are recorded`} in other academic years.
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              const sorted = [...reports].sort(
                (a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime()
              );
              const latest = sorted[0];
              const d = parseReportDate(latest);
              if (!isNaN(d.getTime())) {
                const yr = getAcademicYearOfDate(d);
                setSelectedYear(yr);
                if (latest.month) {
                  setSelectedMonthKey(latest.month);
                  const q = getQuarterForMonthKey(latest.month);
                  if (q) setSelectedQuarter(q);
                }
              }
            }}
            className="px-3.5 py-1.5 bg-[#145A42] hover:bg-[#198754] text-white font-bold rounded-lg transition-colors shadow-xs"
          >
            Switch to Latest Submissions
          </button>
        </div>
      )}

      {/* KPI Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Tile 1: Month Activities */}
        <div className="bg-white rounded-2xl p-5 border border-[#DFEAE2] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-[#64756B] block">
              {formatMonthLabel(selectedMonthKey)}
            </span>
            <div className="text-3xl font-bold text-[#1C3027] mt-1.5 tracking-tight">
              {monthReports.length}
            </div>
          </div>
          <div className="text-[11px] text-[#198754] font-medium flex items-center gap-1.5 mt-3">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{basis === 'verified' ? 'Verified events' : 'Submitted activities'}</span>
          </div>
        </div>

        {/* Tile 2: Quarter Activities */}
        <div className="bg-white rounded-2xl p-5 border border-[#DFEAE2] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-[#64756B] block">
              {selectedQuarter}
            </span>
            <div className="text-3xl font-bold text-[#1C3027] mt-1.5 tracking-tight">
              {quarterReports.length}
            </div>
          </div>
          <div className="text-[11px] text-[#198754] font-medium flex items-center gap-1.5 mt-3">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span>In IIC {formatAcademicYear(selectedYear)}</span>
          </div>
        </div>

        {/* Tile 3: Total Year Activities */}
        <div className="bg-white rounded-2xl p-5 border border-[#DFEAE2] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-[#64756B] block">
              IIC Year {formatAcademicYear(selectedYear)}
            </span>
            <div className="text-3xl font-bold text-[#1C3027] mt-1.5 tracking-tight">
              {yearReports.length}
            </div>
          </div>
          <div className="text-[11px] text-[#145A42] font-medium flex items-center gap-1.5 mt-3">
            <Sparkles className="w-3.5 h-3.5 text-[#198754] shrink-0" />
            <span>Full calendar year total</span>
          </div>
        </div>

        {/* Tile 4: Active Departments */}
        <div className="bg-white rounded-2xl p-5 border border-[#DFEAE2] shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-xs font-semibold text-[#64756B] block">
              Departments Active
            </span>
            <div className="text-3xl font-bold text-[#1C3027] mt-1.5 tracking-tight">
              {activeDepartmentsThisMonth}{' '}
              <span className="text-base font-normal text-[#64756B]">
                / {activeDepartmentsMap.size}
              </span>
            </div>
          </div>
          <div className="text-[11px] text-[#64756B] font-medium mt-3">
            <span>Reporting in {formatMonthLabel(selectedMonthKey)}</span>
          </div>
        </div>
      </div>

      {/* Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Chart 1: Activities by Month (2 Cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-[#1C3027]">Activities by Month</h3>
              <p className="text-xs text-[#64756B] mt-0.5">
                Monthly distribution across IIC Year {formatAcademicYear(selectedYear)}. Click a bar to filter.
              </p>
            </div>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DFEAE2" />
                <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64756B' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64756B' }} />
                <Tooltip
                  cursor={{ fill: '#F5F9F6' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#145A42] text-white text-xs px-3 py-2 rounded-xl shadow-lg border border-[#BCE5D2]/30">
                          <p className="font-bold">{d.full}</p>
                          <p className="mt-0.5 text-[#DDF3E8]">{d.count} activities</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[6, 6, 0, 0]}
                  onClick={(data) => {
                    if (data && data.key) setSelectedMonthKey(data.key);
                  }}
                >
                  {monthlyChartData.map((entry, index) => (
                    <Cell
                      key={`cell-${index}`}
                      fill={entry.isActive ? '#145A42' : '#92D2B5'}
                      className="cursor-pointer transition-colors hover:opacity-80"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: Activities by Quarter (1 Col) */}
        <div className="bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs">
          <div className="mb-5">
            <h3 className="text-base font-bold text-[#1C3027]">Activities by Quarter</h3>
            <p className="text-xs text-[#64756B] mt-0.5">Quarterly progress overview.</p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={quarterlyChartData}
                layout="vertical"
                margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#DFEAE2" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#64756B' }} />
                <YAxis dataKey="quarter" type="category" tick={{ fontSize: 11, fill: '#64756B' }} />
                <Tooltip
                  cursor={{ fill: '#F5F9F6' }}
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const d = payload[0].payload;
                      return (
                        <div className="bg-[#145A42] text-white text-xs px-3 py-2 rounded-xl shadow-lg border border-[#BCE5D2]/30">
                          <p className="font-bold">{d.fullName}</p>
                          <p className="mt-0.5 text-[#DDF3E8]">{d.count} activities</p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Bar
                  dataKey="count"
                  radius={[0, 6, 6, 0]}
                  onClick={(data) => {
                    if (data && data.fullName) setSelectedQuarter(data.fullName);
                  }}
                >
                  {quarterlyChartData.map((entry, index) => (
                    <Cell
                      key={`q-cell-${index}`}
                      fill={entry.isActive ? '#145A42' : index === 0 ? '#198754' : index === 1 ? '#5DB792' : index === 2 ? '#92D2B5' : '#BCE5D2'}
                      className="cursor-pointer transition-colors hover:opacity-80"
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Top & Low Performers Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Performers */}
        <div className="bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-[#198754]" />
              <h3 className="text-base font-bold text-[#1C3027]">Top Performing Departments</h3>
            </div>
            {/* Period switcher */}
            <div className="inline-flex rounded-xl p-0.5 bg-[#F5F9F6] border border-[#DFEAE2] text-xs font-semibold">
              {(['month', 'quarter', 'year'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setRankingPeriod(p)}
                  className={`px-2.5 py-1 rounded-lg capitalize transition-colors ${
                    rankingPeriod === p ? 'bg-white text-[#145A42] shadow-xs font-bold border border-[#DFEAE2]' : 'text-[#64756B] hover:text-[#1C3027]'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            {topPerformers.length === 0 ? (
              <p className="text-xs text-[#64756B] py-6 text-center">
                No activities recorded for this period yet.
              </p>
            ) : (
              topPerformers.map((item, idx) => (
                <div key={item.key} className="flex items-center justify-between gap-3 text-xs p-3 rounded-xl bg-[#EBF7F0] border border-[#CDEED9]">
                  <span className="w-5 h-5 rounded-full bg-[#198754] text-white flex items-center justify-center font-bold text-[11px] shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1 gap-2">
                      <span className="font-bold text-[#1C3027] truncate">{item.name}</span>
                      <span className="font-extrabold text-[#145A42] shrink-0">{item.currentPeriodCount} reports</span>
                    </div>
                    <div className="w-full bg-[#DFEAE2] h-1.5 rounded-full overflow-hidden">
                      <div
                        className="bg-[#145A42] h-full rounded-full transition-all"
                        style={{ width: `${Math.max(5, (item.currentPeriodCount / maxTopCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <StreamBadge type={item.type} />
                </div>
              ))
            )}
          </div>
        </div>

        {/* Departments Needing Attention */}
        <div className="bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-5 h-5 text-amber-500" />
            <h3 className="text-base font-bold text-[#1C3027]">Departments with Lowest / 0 Activity</h3>
          </div>

          <div className="space-y-3">
            {lowPerformers.length === 0 ? (
              <p className="text-xs text-[#64756B] py-6 text-center">
                All departments have submitted activities!
              </p>
            ) : (
              lowPerformers.map((item, idx) => (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-3 text-xs p-3 rounded-xl bg-[#FEF2F2] border border-[#FEE2E2]"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 font-bold text-rose-700 text-center shrink-0">{idx + 1}</span>
                    <StreamBadge type={item.type} />
                    <span className="font-semibold text-[#1C3027] truncate">{item.name}</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-bold text-rose-600 block">
                      {item.currentPeriodCount} activities
                    </span>
                    <span className="text-[10px] text-[#64756B] block">
                      Year total: {item.yearCount}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Comprehensive Department Ranking Table */}
      <div className="bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#DFEAE2]">
          <div>
            <h3 className="text-base font-bold text-[#1C3027]">Department Ranking Table</h3>
            <p className="text-xs text-[#64756B] mt-0.5">
              Ranked by annual IIC activities ({formatAcademicYear(selectedYear)}).
            </p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#DFEAE2] bg-[#F5F9F6] text-[#64756B] font-semibold">
                <th className="py-3 px-3 text-center">Rank</th>
                <th className="py-3 px-3">Stream</th>
                <th className="py-3 px-3">Department</th>
                <th className="py-3 px-3 text-center">{formatMonthLabel(selectedMonthKey)}</th>
                <th className="py-3 px-3 text-center">{selectedQuarter}</th>
                <th className="py-3 px-3 text-center font-bold text-[#145A42]">Annual Total</th>
                <th className="py-3 px-3">Last Submitted</th>
                <th className="py-3 px-3">Monthly Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DFEAE2]">
              {departmentRankingList.map((row, idx) => (
                <tr key={row.key} className="hover:bg-[#F5F9F6]/80 transition-colors">
                  <td className="py-3 px-3 text-center font-bold text-[#64756B]">
                    {row.yearCount > 0 ? idx + 1 : '—'}
                  </td>
                  <td className="py-3 px-3">
                    <StreamBadge type={row.type} />
                  </td>
                  <td className="py-3 px-3 font-semibold text-[#1C3027]">{row.name}</td>
                  <td className="py-3 px-3 text-center font-medium text-[#1C3027]">
                    {row.monthCount}
                  </td>
                  <td className="py-3 px-3 text-center font-medium text-[#1C3027]">
                    {row.quarterCount}
                  </td>
                  <td className="py-3 px-3 text-center font-bold text-[#145A42] bg-[#F5F9F6]/60">
                    {row.yearCount}
                  </td>
                  <td className="py-3 px-3 text-[#64756B] whitespace-nowrap">
                    {row.lastSubmitted ? formatDate(row.lastSubmitted) : '—'}
                  </td>
                  <td className="py-3 px-3">
                    {row.monthCount > 0 ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-[#DDF3E8] text-[#145A42] border border-[#BCE5D2]">
                        Active
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                        Pending
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
