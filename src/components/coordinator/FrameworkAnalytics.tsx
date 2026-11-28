import React, { useState, useMemo } from 'react';
import type { Report, Department, ComplianceItem } from '@/types';
import {
  IIC_CALENDAR,
  CELEBRATION_DAYS,
  RND_ACTIVITIES,
  NISP_ACTIVITIES,
  type CelebrationDay,
} from '@/utils/framework';
import { supabase, IS_TEST_MODE } from '@/services/supabase';

interface FrameworkAnalyticsProps {
  reports: Report[];
  departments: Department[];
  compliance: Record<string, ComplianceItem>;
  selectedYear: number;
  selectedStream: string;
  basis: 'all' | 'verified';
  onUpdateCompliance?: (id: string, updates: Partial<ComplianceItem>) => void;
}

export const FrameworkAnalytics: React.FC<FrameworkAnalyticsProps> = ({
  reports,
  departments,
  compliance,
  selectedYear,
  selectedStream,
  basis,
  onUpdateCompliance,
}) => {
  const ACAD_START = 8; // Sep (0-indexed)
  const Y = selectedYear;
  const yearLabel = `${Y}–${String((Y + 1) % 100).padStart(2, '0')}`;
  const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const FULL_MONTH_NAMES = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  // Collapsible section open/closed state
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    month: false,
    cal: false,
    days: false,
    nisp: false,
    rnd: false,
  });

  const toggleSection = (sec: string) => {
    setOpenSections((prev) => ({ ...prev, [sec]: !prev[sec] }));
  };

  const now = new Date();
  const currentMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

  // 12 months for this academic year (Sep to Aug)
  const academicMonths = useMemo(() => {
    return Array.from({ length: 12 }, (_, i) => {
      const mIdx = (ACAD_START + i) % 12;
      const yr = Y + (ACAD_START + i >= 12 ? 1 : 0);
      const key = `${yr}-${String(mIdx + 1).padStart(2, '0')}`;
      const nowYr = now.getFullYear();
      const nowM = now.getMonth();
      const st =
        yr < nowYr || (yr === nowYr && mIdx < nowM)
          ? 'past'
          : yr === nowYr && mIdx === nowM
          ? 'current'
          : 'future';
      return {
        key,
        year: yr,
        monthIndex: mIdx,
        short: MONTH_NAMES[mIdx],
        label: `${FULL_MONTH_NAMES[mIdx]} ${yr}`,
        st,
      };
    });
  }, [Y]);

  // Current quarter number 1..4
  const quarterNow = useMemo(() => {
    const curIdx = academicMonths.findIndex((m) => m.st === 'current');
    if (curIdx === -1) {
      if (academicMonths.every((m) => m.st === 'past')) return 5;
      return 1;
    }
    return Math.floor(curIdx / 3) + 1;
  }, [academicMonths]);

  // Counted reports strictly in this academic year and stream
  const countedReports = useMemo(() => {
    return reports.filter((r) => {
      if (r.submission && r.submission !== 'Submitted') return false;
      if (basis === 'verified' && r.verification !== 'Verified') return false;
      if (r.verification === 'Rejected') return false;
      if (selectedStream && r.type !== selectedStream) return false;

      // Match year
      const mMatch = /^(\d{4})-(\d{2})$/.exec(r.month || '');
      const rDate = mMatch
        ? new Date(parseInt(mMatch[1], 10), parseInt(mMatch[2], 10) - 1, 15)
        : new Date(r.created_at || 0);
      const rAy = rDate.getMonth() >= ACAD_START ? rDate.getFullYear() : rDate.getFullYear() - 1;
      return rAy === Y;
    });
  }, [reports, basis, selectedStream, Y]);

  // Active departments map
  const activeDeptsMap = useMemo(() => {
    const map = new Map<string, { type: 'Aided' | 'SF'; name: string }>();
    departments
      .filter((d) => !selectedStream || d.type === selectedStream)
      .forEach((d) => map.set(`${d.type}|${d.name}`, { type: d.type, name: d.name }));
    countedReports.forEach((r) => {
      const key = `${r.type}|${r.dept}`;
      if (!map.has(key)) map.set(key, { type: r.type, name: r.dept });
    });
    return map;
  }, [departments, selectedStream, countedReports]);

  const totalDepts = activeDeptsMap.size;

  // Helper to test if a report matches a framework key
  const matchAct = (r: Report, key: string) => {
    if (r.iic_activity === key) return true;
    if (!r.iic_activity) return false;
    return r.iic_activity.startsWith(key);
  };

  const tally = (key: string) => {
    const matched = countedReports.filter((r) => matchAct(r, key));
    const depts = Array.from(new Set(matched.map((r) => r.dept)));
    return { n: matched.length, depts };
  };

  // -------------------------------------------------------------
  // 1. MONTHLY SUBMISSION GAP (Screenshot 7)
  // -------------------------------------------------------------
  const gapData = useMemo(() => {
    const deptGrid = new Map<string, Record<string, number>>();
    activeDeptsMap.forEach((_, k) => deptGrid.set(k, {}));

    countedReports.forEach((r) => {
      const k = `${r.type}|${r.dept}`;
      const m = r.month || '';
      const g = deptGrid.get(k);
      if (g && m) {
        g[m] = (g[m] || 0) + 1;
      }
    });

    const mStats = academicMonths.map((m) => {
      const active = Array.from(deptGrid.values()).filter((g) => (g[m.key] || 0) > 0).length;
      const count = countedReports.filter((r) => r.month === m.key).length;
      return { ...m, active, count };
    });

    const pastM = mStats.filter((m) => m.st === 'past');
    const curM = mStats.find((m) => m.st === 'current');
    const seenM = mStats.filter((m) => m.st !== 'future');

    const avgCoverage =
      seenM.length && totalDepts
        ? Math.round((seenM.reduce((s, m) => s + m.active / totalDepts, 0) / seenM.length) * 100)
        : 0;

    const worstMonth =
      pastM.length > 0
        ? pastM.reduce((a, b) => (b.active < a.active ? b : a))
        : null;

    const deptRows = Array.from(activeDeptsMap.entries())
      .map(([k, d]) => {
        const g = deptGrid.get(k) || {};
        const missed = pastM.filter((m) => !g[m.key]);
        const total = Object.values(g).reduce((a, b) => a + b, 0);
        return { ...d, key: k, g, missed, total };
      })
      .sort(
        (a, b) =>
          b.missed.length - a.missed.length ||
          a.total - b.total ||
          a.name.localeCompare(b.name)
      );

    const neverSubmitted = deptRows.filter((d) => d.total === 0).length;

    // Focus list
    const focusItems: Array<{ cls: 'warn' | 'bad'; tag: string; text: string; sub: string }> = [];
    if (curM && totalDepts) {
      const left = totalDepts - curM.active;
      if (left > 0) {
        focusItems.push({
          cls: 'warn',
          tag: 'This month',
          text: `${left} of ${totalDepts} departments have not submitted for ${curM.label} yet`,
          sub: 'Reminders go out on the 20th. Follow up with the departments marked in the table below.',
        });
      }
    }

    deptRows
      .filter((d) => d.missed.length > 0)
      .forEach((d) => {
        focusItems.push({
          cls: d.missed.length >= 3 ? 'bad' : 'warn',
          tag: `${d.missed.length} month${d.missed.length > 1 ? 's' : ''} missed`,
          text: `${d.name} (${d.type})`,
          sub: `No report in ${d.missed.map((m) => m.short).join(', ')}${
            d.total ? ` · ${d.total} report(s) this year` : ' · nothing submitted this year'
          }`,
        });
      });

    return {
      mStats,
      avgCoverage,
      worstMonth,
      neverSubmitted,
      curM,
      deptRows,
      focusItems: focusItems.slice(0, 8),
      moreFocusCount: Math.max(0, focusItems.length - 8),
    };
  }, [activeDeptsMap, academicMonths, countedReports, totalDepts]);

  // -------------------------------------------------------------
  // 2. IIC CALENDAR ACTIVITIES (Screenshot 9)
  // -------------------------------------------------------------
  const calendarData = useMemo(() => {
    const items: Array<{
      q: string;
      qNo: number;
      idx: number;
      title: string;
      level: string;
      t: { n: number; depts: string[] };
      st: 'done' | 'overdue' | 'due' | 'upcoming';
      big: boolean;
    }> = [];

    const qs = ['Quarter 1', 'Quarter 2', 'Quarter 3', 'Quarter 4'];
    qs.forEach((q, qi) => {
      const qObj = IIC_CALENDAR[q];
      if (qObj) {
        qObj.items.forEach((it, i) => {
          const key = `cal|${q}|${i + 1}`;
          const t = tally(key);
          const qNo = qi + 1;
          const st = t.n > 0 ? 'done' : qNo < quarterNow ? 'overdue' : qNo === quarterNow ? 'due' : 'upcoming';
          items.push({
            q,
            qNo,
            idx: i + 1,
            title: it.title,
            level: it.level,
            t,
            st,
            big: it.level.includes('3') || it.level.includes('4'),
          });
        });
      }
    });

    const doneCount = items.filter((x) => x.st === 'done').length;
    const overdueCount = items.filter((x) => x.st === 'overdue').length;
    const dueCount = items.filter((x) => x.st === 'due').length;

    const contributingDepts = new Set(
      countedReports.filter((r) => r.iic_activity && r.iic_activity.startsWith('cal|')).map((r) => `${r.type}|${r.dept}`)
    ).size;

    const monthlyCounts = academicMonths.map((m) => {
      const l = countedReports.filter((r) => r.month === m.key && r.iic_activity && r.iic_activity.startsWith('cal|'));
      return {
        short: m.short,
        label: m.label,
        count: l.length,
        st: m.st,
      };
    });

    const maxMonthCal = Math.max(1, ...monthlyCounts.map((c) => c.count));

    const quarterStatus = qs.map((q) => {
      const qItems = items.filter((x) => x.q === q);
      const done = qItems.filter((x) => x.st === 'done').length;
      return { q, label: q.replace('Quarter ', 'Q'), done, total: 6 };
    });

    // Where to concentrate
    const focusItems = items
      .filter((x) => x.st === 'overdue' || x.st === 'due')
      .sort((a, b) => {
        const order = { overdue: 0, due: 1, upcoming: 2, done: 3 };
        return order[a.st] - order[b.st] || Number(b.big) - Number(a.big);
      })
      .map((x) => ({
        cls: (x.st === 'overdue' ? 'bad' : 'warn') as 'bad' | 'warn',
        tag: x.st === 'overdue' ? 'Overdue' : 'Due this quarter',
        text: `${x.qNo}.${x.idx} ${x.title}`,
        sub: `${x.q} · Level ${x.level}${x.big ? ' · higher level, counts more in IIC rating' : ''}`,
      }));

    return {
      items,
      doneCount,
      overdueCount,
      dueCount,
      contributingDepts,
      monthlyCounts,
      maxMonthCal,
      quarterStatus,
      focusItems: focusItems.slice(0, 8),
      moreFocusCount: Math.max(0, focusItems.length - 8),
    };
  }, [countedReports, quarterNow, academicMonths]);

  // -------------------------------------------------------------
  // 3. IIC IMPORTANT DAY CELEBRATIONS (Screenshot 8)
  // -------------------------------------------------------------
  const celebrationData = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const items = CELEBRATION_DAYS.map((d) => {
      const key = `day|${d.date}`;
      const t = tally(key);
      const [mStr, dayStr] = d.date.split('-');
      const mNum = parseInt(mStr, 10);
      const dayNum = parseInt(dayStr, 10);
      const calYear = mNum >= 9 ? Y : Y + 1;
      const dateObj = new Date(calYear, mNum - 1, dayNum);

      let st: 'done' | 'missed' | 'upcoming' = 'missed';
      if (t.n > 0) {
        st = 'done';
      } else if (dateObj > today) {
        st = 'upcoming';
      } else {
        st = 'missed';
      }

      const daysLeft = Math.round((dateObj.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
      const mKey = `${calYear}-${mStr}`;

      return {
        ...d,
        t,
        dateObj,
        calYear,
        st,
        daysLeft,
        mKey,
      };
    });

    const doneCount = items.filter((x) => x.st === 'done').length;
    const missedCount = items.filter((x) => x.st === 'missed').length;

    const upcomingDays = items
      .filter((x) => x.st === 'upcoming')
      .sort((a, b) => a.dateObj.getTime() - b.dateObj.getTime());

    const nextCelebration = upcomingDays[0] || null;

    // Monthly bars
    const monthStats = academicMonths.map((m) => {
      const monthDays = items.filter((x) => x.mKey === m.key);
      const done = monthDays.filter((x) => x.st === 'done').length;
      const missed = monthDays.filter((x) => x.st === 'missed').length;
      const upcoming = monthDays.filter((x) => x.st === 'upcoming').length;
      return {
        short: m.short,
        label: m.label,
        total: monthDays.length,
        done,
        missed,
        upcoming,
        st: m.st,
      };
    });

    // Where to concentrate
    const focusItems: Array<{ cls: 'bad' | 'warn'; tag: string; text: string; sub: string }> = [];
    items
      .filter((x) => x.st === 'missed')
      .forEach((x) => {
        focusItems.push({
          cls: 'bad',
          tag: 'Missed',
          text: x.name,
          sub: `${x.displayDate} ${x.calYear} · no report tagged. If it was celebrated, tag the report in All reports.`,
        });
      });

    upcomingDays
      .filter((x) => x.daysLeft <= 60)
      .forEach((x) => {
        focusItems.push({
          cls: 'warn',
          tag: 'Plan now',
          text: x.name,
          sub: `${x.displayDate} ${x.calYear} · in ${x.daysLeft} day${x.daysLeft === 1 ? '' : 's'}`,
        });
      });

    return {
      items,
      doneCount,
      missedCount,
      nextCelebration,
      monthStats,
      focusItems: focusItems.slice(0, 8),
      moreFocusCount: Math.max(0, focusItems.length - 8),
    };
  }, [academicMonths, Y]);

  // -------------------------------------------------------------
  // 4. NISP STATUS (Screenshot 10)
  // -------------------------------------------------------------
  const nispData = useMemo(() => {
    const items = NISP_ACTIVITIES.map((act) => {
      const code = act.code;
      const compKey = `${Y}:${code}`;
      const record = compliance[compKey] || {};
      const t = tally(`nisp|${code}`);

      // Auto-calculated status
      let status = record.status || 'Not started';
      let auto = false;
      if (status === 'Not started' && t.n > 0) {
        status = 'In progress';
        auto = true;
      }

      const targetMonth = record.target || '';
      let isOverdue = false;
      if (status !== 'Achieved' && status !== 'Not applicable' && targetMonth) {
        const tMatch = academicMonths.find((m) => m.key === targetMonth);
        if (tMatch && tMatch.st === 'past') {
          isOverdue = true;
        }
      }

      return {
        ...act,
        t,
        status,
        targetMonth,
        remarks: record.remarks || '',
        auto,
        isOverdue,
      };
    });

    const achieved = items.filter((x) => x.status === 'Achieved').length;
    const inProgress = items.filter((x) => x.status === 'In progress').length;
    const notStarted = items.filter((x) => x.status === 'Not started').length;
    const notApplicable = items.filter((x) => x.status === 'Not applicable').length;
    const openCount = inProgress + notStarted;
    const overdueCount = items.filter((x) => x.isOverdue).length;

    const totalEligible = NISP_ACTIVITIES.length - notApplicable;
    const readinessPct = totalEligible > 0 ? Math.round(((achieved + inProgress * 0.5) / totalEligible) * 100) : 0;

    // Monthly NISP reports
    const monthlyReports = academicMonths.map((m) => {
      const count = countedReports.filter((r) => r.month === m.key && r.iic_activity && r.iic_activity.startsWith('nisp|')).length;
      return { short: m.short, label: m.label, count, st: m.st };
    });
    const maxMonthNisp = Math.max(1, ...monthlyReports.map((c) => c.count));

    // Target month distribution
    const targetCols = academicMonths.map((m) => {
      const targeted = items.filter((x) => x.targetMonth === m.key);
      const a = targeted.filter((x) => x.status === 'Achieved').length;
      const p = targeted.filter((x) => x.status === 'In progress').length;
      const ns = targeted.filter((x) => x.status === 'Not started').length;
      return {
        short: m.short,
        label: m.label,
        total: targeted.length,
        a,
        p,
        ns,
        st: m.st,
      };
    });

    // Where to concentrate
    const focusItems: Array<{ cls: 'bad' | 'warn' | 'neutral'; tag: string; text: string; sub: string }> = [];
    items
      .filter((x) => x.isOverdue)
      .forEach((x) => {
        focusItems.push({
          cls: 'bad',
          tag: 'Past target',
          text: `${x.number}. ${x.title}`,
          sub: `Target ${x.targetMonth} · ${x.status} · ${x.t.n} report(s)`,
        });
      });

    items
      .filter((x) => !x.targetMonth && x.status === 'Not started')
      .forEach((x) => {
        focusItems.push({
          cls: 'bad',
          tag: 'Not started',
          text: `${x.number}. ${x.title}`,
          sub: 'No reports yet and no target month set.',
        });
      });

    items
      .filter((x) => !x.targetMonth && x.status === 'In progress')
      .forEach((x) => {
        focusItems.push({
          cls: 'warn',
          tag: 'In progress',
          text: `${x.number}. ${x.title}`,
          sub: `${x.t.n} report(s) · no target month set`,
        });
      });

    return {
      items,
      achieved,
      inProgress,
      notStarted,
      notApplicable,
      openCount,
      overdueCount,
      readinessPct,
      monthlyReports,
      maxMonthNisp,
      targetCols,
      focusItems: focusItems.slice(0, 8),
      moreFocusCount: Math.max(0, focusItems.length - 8),
    };
  }, [academicMonths, compliance, Y, countedReports]);

  // -------------------------------------------------------------
  // 5. PRESCRIBED R&D ACTIVITIES (Screenshot 11)
  // -------------------------------------------------------------
  const rndData = useMemo(() => {
    const elapsedMonths = academicMonths.filter((m) => m.st !== 'future').length;
    const pace = Math.min(RND_ACTIVITIES.length, Math.round((RND_ACTIVITIES.length * elapsedMonths) / 12));

    const subThemes = Array.from(new Set(RND_ACTIVITIES.map((r) => r.subTheme)));

    const items = RND_ACTIVITIES.map((act, i) => {
      const t = tally(`rnd|${act.code}`);
      const done = t.n > 0;
      return {
        ...act,
        idx: i + 1,
        t,
        done,
      };
    });

    const doneCount = items.filter((x) => x.done).length;

    const themeStats = subThemes.map((th) => {
      const thItems = items.filter((x) => x.subTheme === th);
      const done = thItems.filter((x) => x.done).length;
      return { subTheme: th, total: thItems.length, done };
    });

    const themesCovered = themeStats.filter((x) => x.done > 0).length;
    const behindPace = Math.max(0, pace - doneCount);

    const contributingDepts = new Set(
      countedReports.filter((r) => r.iic_activity && r.iic_activity.startsWith('rnd|')).map((r) => `${r.type}|${r.dept}`)
    ).size;

    const monthlyReports = academicMonths.map((m) => {
      const count = countedReports.filter((r) => r.month === m.key && r.iic_activity && r.iic_activity.startsWith('rnd|')).length;
      return { short: m.short, label: m.label, count, st: m.st };
    });
    const maxMonthRnd = Math.max(1, ...monthlyReports.map((c) => c.count));

    // Where to concentrate
    const focusItems: Array<{ cls: 'bad' | 'warn'; tag: string; text: string; sub: string }> = [];
    themeStats
      .filter((th) => th.done === 0)
      .forEach((th) => {
        focusItems.push({
          cls: 'bad',
          tag: 'Sub-theme not started',
          text: th.subTheme,
          sub: `0 of ${th.total} activities completed in this sub-theme`,
        });
      });

    items
      .filter((x) => !x.done)
      .slice(0, 5)
      .forEach((x) => {
        focusItems.push({
          cls: 'warn',
          tag: 'Not done',
          text: `R&D ${x.idx}. ${x.title}`,
          sub: `${x.subTheme} · ${x.duration}`,
        });
      });

    return {
      items,
      doneCount,
      themesCovered,
      behindPace,
      totalThemes: subThemes.length,
      contributingDepts,
      monthlyReports,
      maxMonthRnd,
      themeStats,
      focusItems: focusItems.slice(0, 8),
      moreFocusCount: Math.max(0, focusItems.length - 8),
    };
  }, [academicMonths, countedReports]);

  // Handler for saving compliance edits (NISP)
  const handleSaveComplianceField = async (code: string, field: string, val: string) => {
    const compKey = `${Y}:${code}`;
    const updates = { [field]: val, updated_at: new Date().toISOString() };
    if (onUpdateCompliance) {
      onUpdateCompliance(compKey, updates);
    }
    if (!IS_TEST_MODE) {
      try {
        await supabase.from('compliance').upsert({
          id: compKey,
          code,
          year: Y,
          ...updates,
        });
      } catch (e) {
        console.warn('Compliance save error:', e);
      }
    }
  };

  return (
    <div className="panel" id="fw" style={{ marginTop: '24px' }}>
      {/* ========================================================= */}
      {/* SECTION 1: MONTHLY SUBMISSION GAP (Screenshot 7)           */}
      {/* ========================================================= */}
      <section className="box" id="fw-month" style={{ marginBottom: '24px' }}>
        <div className="dashhead" style={{ marginBottom: '16px' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>Monthly submission gap · {yearLabel}</h2>
            <div className="subhead" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              {gapData.avgCoverage}% average coverage
            </div>
          </div>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            Every department is expected to submit at least one report each month (Sep–Aug).
          </p>
        </div>

        {/* 4 KPI Tiles */}
        <div className="tiles" style={{ marginBottom: '18px' }}>
          <div className="tile">
            <div className="v" style={{ color: gapData.avgCoverage >= 50 ? 'var(--ok)' : 'var(--bad)' }}>
              {gapData.avgCoverage}%
            </div>
            <div className="k">average monthly coverage</div>
          </div>
          <div className="tile">
            <div className="v">
              {gapData.curM ? `${gapData.curM.active}/${totalDepts}` : '—'}
            </div>
            <div className="k">{gapData.curM ? `submitted in ${gapData.curM.label}` : 'current month'}</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: 'var(--warn)' }}>
              {gapData.worstMonth ? gapData.worstMonth.short : '—'}
            </div>
            <div className="k">
              {gapData.worstMonth
                ? `lowest month (${Math.round((gapData.worstMonth.active / (totalDepts || 1)) * 100)}%)`
                : 'lowest month'}
            </div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: gapData.neverSubmitted > 0 ? 'var(--bad)' : 'var(--ok)' }}>
              {gapData.neverSubmitted}
            </div>
            <div className="k">departments with no report this year</div>
          </div>
        </div>

        {/* Split: Stacked Monthly Chart + Where to Concentrate */}
        <div className="gx-split">
          {/* Left Chart */}
          <div className="gx-cols">
            <div className="gx-colhead">
              <h3>Departments that submitted each month (out of {totalDepts})</h3>
            </div>
            <div className="gx-coltrack" style={{ display: 'flex', alignItems: 'flex-end', height: '180px', gap: '8px', padding: '16px 0 0' }}>
              {gapData.mStats.map((m) => {
                const isFut = m.st === 'future';
                const submittedPct = isFut || !totalDepts ? 0 : Math.round((m.active / totalDepts) * 100);
                const gapPct = isFut || !totalDepts ? 0 : 100 - submittedPct;

                return (
                  <div key={m.key} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%' }}>
                    <div style={{ fontSize: '11px', color: m.active / (totalDepts || 1) < 0.5 && m.st === 'past' ? 'var(--bad)' : 'var(--muted)', marginBottom: '4px', whiteSpace: 'nowrap' }}>
                      {isFut ? '' : `${m.active}/${totalDepts}`}
                    </div>
                    <div
                      style={{
                        flex: 1,
                        width: '100%',
                        maxWidth: '28px',
                        background: isFut ? 'repeating-linear-gradient(45deg, transparent, transparent 5px, rgba(255,255,255,0.03) 5px, rgba(255,255,255,0.03) 10px)' : 'var(--sunk)',
                        borderRadius: '4px',
                        overflow: 'hidden',
                        display: 'flex',
                        flexDirection: 'column-reverse',
                        border: m.st === 'current' ? '1px solid var(--accent)' : 'none',
                      }}
                    >
                      {!isFut && (
                        <>
                          <div style={{ height: `${submittedPct}%`, background: 'var(--ok)', transition: 'height 0.3s' }} title={`${m.label}: ${m.active} submitted`} />
                          <div style={{ height: `${gapPct}%`, background: m.st === 'current' ? 'var(--warn)' : 'var(--bad)', opacity: 0.8, transition: 'height 0.3s' }} title={`${m.label}: ${totalDepts - m.active} missed/pending`} />
                        </>
                      )}
                    </div>
                    <div style={{ fontSize: '12px', marginTop: '6px', color: m.st === 'current' ? 'var(--accent)' : 'var(--muted)', fontWeight: m.st === 'current' ? 700 : 400 }}>
                      {m.short}
                    </div>
                  </div>
                );
              })}
            </div>
            {/* Legend */}
            <div className="row" style={{ marginTop: '14px', gap: '16px', fontSize: '12px', color: 'var(--muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', background: 'var(--ok)', borderRadius: '2px' }} /> Submitted
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', background: 'var(--bad)', borderRadius: '2px' }} /> Missed (gap)
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', background: 'var(--warn)', borderRadius: '2px' }} /> Yet to submit this month
              </span>
            </div>
            {gapData.worstMonth && (
              <p className="hint" style={{ marginTop: '8px' }}>
                Lowest month so far: <b>{gapData.worstMonth.label}</b>, {gapData.worstMonth.active} of {totalDepts} departments ({Math.round((gapData.worstMonth.active / totalDepts) * 100)}%). Red labels mark months under 50%.
              </p>
            )}
          </div>

          {/* Right: Where to Concentrate */}
          <div className="gx-focus">
            <h3>WHERE TO CONCENTRATE</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {gapData.focusItems.map((item, idx) => (
                <div key={idx} className={`gx-focus-item ${item.cls}`} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <span className={`pill p-${item.cls}`} style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                    {item.tag}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--fg)' }}>
                      {item.text}
                    </div>
                    <div className="hint" style={{ fontSize: '11px', marginTop: '2px' }}>
                      {item.sub}
                    </div>
                  </div>
                </div>
              ))}
              {gapData.moreFocusCount > 0 && (
                <div className="hint" style={{ fontSize: '12px', marginTop: '4px' }}>
                  + {gapData.moreFocusCount} more in the table below.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible Department x Month Grid */}
        <details
          className="gx-detail"
          open={openSections.month}
          onToggle={(e) => setOpenSections((p) => ({ ...p, month: (e.target as HTMLDetailsElement).open }))}
          style={{ marginTop: '20px' }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>
            Department × month grid ({totalDepts} departments)
          </summary>
          <div className="scroll" style={{ marginTop: '12px' }}>
            <table className="fw-tbl gx-grid">
              <thead>
                <tr>
                  <th>Department</th>
                  {academicMonths.map((m) => (
                    <th key={m.key} className={`n ${m.key === currentMonthKey ? 'gx-nowcol' : ''}`}>
                      {m.short}
                    </th>
                  ))}
                  <th className="n">Total</th>
                  <th className="n">Missed</th>
                </tr>
              </thead>
              <tbody>
                {gapData.deptRows.map((d) => (
                  <tr key={d.key}>
                    <td style={{ minWidth: '180px' }}>
                      {d.name} <span className="tag">{d.type}</span>
                    </td>
                    {academicMonths.map((m) => {
                      const count = d.g[m.key];
                      if (count) {
                        return (
                          <td key={m.key} className="n gx-c ok">
                            {count}
                          </td>
                        );
                      }
                      if (m.st === 'past') {
                        return (
                          <td key={m.key} className="n gx-c bad" title="Missed">
                            ✕
                          </td>
                        );
                      }
                      if (m.st === 'current') {
                        return (
                          <td key={m.key} className="n gx-c warn" title="Not yet">
                            ·
                          </td>
                        );
                      }
                      return <td key={m.key} className="n gx-c" />;
                    })}
                    <td className="n">
                      <b>{d.total}</b>
                    </td>
                    <td className="n">
                      {d.missed.length > 0 ? (
                        <b style={{ color: 'var(--bad)' }}>{d.missed.length}</b>
                      ) : (
                        '0'
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="hint" style={{ marginTop: '8px' }}>
            ✕ missed · · not yet this month · number = reports submitted.
          </p>
        </details>
      </section>

      {/* ========================================================= */}
      {/* SECTION 2: IIC CALENDAR (Screenshot 9)                    */}
      {/* ========================================================= */}
      <section className="box" id="fw-cal" style={{ marginBottom: '24px' }}>
        <div className="dashhead" style={{ marginBottom: '16px' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>IIC calendar · mandatory activities · {yearLabel}</h2>
            <div className="subhead" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              {calendarData.doneCount} of 24 done
            </div>
          </div>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            From the IIC 9.0 calendar. An activity is done once a department submits a report tagged with it.
          </p>
        </div>

        {/* 4 KPI Tiles */}
        <div className="tiles" style={{ marginBottom: '18px' }}>
          <div className="tile">
            <div className="v">{calendarData.doneCount}/24</div>
            <div className="k">activities done</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: calendarData.overdueCount > 0 ? 'var(--bad)' : 'var(--ok)' }}>
              {calendarData.overdueCount}
            </div>
            <div className="k">overdue (past quarters)</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: 'var(--warn)' }}>{calendarData.dueCount}</div>
            <div className="k">due this quarter</div>
          </div>
          <div className="tile">
            <div className="v">{calendarData.contributingDepts}/{totalDepts}</div>
            <div className="k">departments contributing</div>
          </div>
        </div>

        {/* Split: Stacked Figure (Monthly + Quarterly) + Where to Concentrate */}
        <div className="gx-split">
          <div className="gx-stackfig" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Monthly Reports on Calendar Activities */}
            <div>
              <h3>Reports on IIC calendar activities per month</h3>
              <div style={{ display: 'flex', alignItems: 'flex-end', height: '140px', gap: '8px', padding: '16px 0 0' }}>
                {calendarData.monthlyCounts.map((m) => {
                  const h = m.count ? Math.max(8, Math.round((m.count / calendarData.maxMonthCal) * 100)) : 0;
                  return (
                    <div key={m.short} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%' }}>
                      <div style={{ fontSize: '11px', color: m.st === 'past' && !m.count ? 'var(--bad)' : 'var(--muted)', marginBottom: '4px' }}>
                        {m.st === 'future' ? '' : m.count}
                      </div>
                      <div style={{ flex: 1, width: '100%', maxWidth: '24px', background: 'var(--sunk)', borderRadius: '4px', overflow: 'hidden', display: 'flex', flexDirection: 'column-reverse' }}>
                        <div style={{ height: `${h}%`, background: 'var(--accent)', transition: 'height 0.3s' }} />
                      </div>
                      <div style={{ fontSize: '11px', marginTop: '6px', color: m.st === 'current' ? 'var(--accent)' : 'var(--muted)' }}>
                        {m.short}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="hint" style={{ marginTop: '8px' }}>
                Red labels mark past months with no calendar activity.
              </p>
            </div>

            {/* Status by quarter */}
            <div>
              <h3>Status by quarter</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                {calendarData.quarterStatus.map((q) => {
                  const pct = Math.round((q.done / 6) * 100);
                  return (
                    <div key={q.q} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ width: '28px', fontSize: '13px', fontWeight: 600 }}>{q.label}</span>
                      <div style={{ flex: 1, height: '16px', background: 'var(--sunk)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: 'var(--warn)', borderRadius: '4px' }} />
                      </div>
                      <span style={{ fontSize: '12px', minWidth: '32px', textAlign: 'right' }}>
                        {q.done}/6
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Where to Concentrate */}
          <div className="gx-focus">
            <h3>WHERE TO CONCENTRATE</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {calendarData.focusItems.map((item, idx) => (
                <div key={idx} className={`gx-focus-item ${item.cls}`} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <span className={`pill p-${item.cls}`} style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                    {item.tag}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--fg)' }}>
                      {item.text}
                    </div>
                    <div className="hint" style={{ fontSize: '11px', marginTop: '2px' }}>
                      {item.sub}
                    </div>
                  </div>
                </div>
              ))}
              {calendarData.moreFocusCount > 0 && (
                <div className="hint" style={{ fontSize: '12px', marginTop: '4px' }}>
                  + {calendarData.moreFocusCount} more in the table below.
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible All 24 Activities Table */}
        <details
          className="gx-detail"
          open={openSections.cal}
          onToggle={(e) => setOpenSections((p) => ({ ...p, cal: (e.target as HTMLDetailsElement).open }))}
          style={{ marginTop: '20px' }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>
            All 24 activities
          </summary>
          <div className="scroll" style={{ marginTop: '12px' }}>
            <table className="fw-tbl">
              <thead>
                <tr>
                  <th className="n">#</th>
                  <th>Activity</th>
                  <th className="n">Reports</th>
                  <th>Departments</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {calendarData.items.map((x) => (
                  <tr key={`${x.q}-${x.idx}`}>
                    <td className="n">
                      {x.qNo}.{x.idx}
                    </td>
                    <td>
                      {x.title}
                      <div className="hint">Level {x.level}</div>
                    </td>
                    <td className="n">
                      <b>{x.t.n}</b>
                    </td>
                    <td style={{ minWidth: '160px' }}>
                      {x.t.depts.length ? x.t.depts.join(', ') : <span className="hint">—</span>}
                    </td>
                    <td>
                      <span
                        className={`pill p-${
                          x.st === 'done' ? 'ok' : x.st === 'overdue' ? 'bad' : x.st === 'due' ? 'warn' : 'neutral'
                        }`}
                      >
                        {x.st === 'done'
                          ? 'Done'
                          : x.st === 'overdue'
                          ? 'Not done'
                          : x.st === 'due'
                          ? 'Due this quarter'
                          : 'Upcoming'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      {/* ========================================================= */}
      {/* SECTION 3: IMPORTANT DAY CELEBRATIONS (Screenshot 8)      */}
      {/* ========================================================= */}
      <section className="box" id="fw-days" style={{ marginBottom: '24px' }}>
        <div className="dashhead" style={{ marginBottom: '16px' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>IIC important day celebrations · {yearLabel}</h2>
            <div className="subhead" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              {celebrationData.doneCount} of 16 celebrated
            </div>
          </div>
        </div>

        {/* 4 KPI Tiles */}
        <div className="tiles" style={{ marginBottom: '18px' }}>
          <div className="tile">
            <div className="v">{celebrationData.doneCount}/16</div>
            <div className="k">celebrated</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: celebrationData.missedCount > 0 ? 'var(--bad)' : 'var(--ok)' }}>
              {celebrationData.missedCount}
            </div>
            <div className="k">missed so far</div>
          </div>
          <div className="tile">
            <div className="v" style={{ fontSize: '20px', color: 'var(--accent)' }}>
              {celebrationData.nextCelebration ? celebrationData.nextCelebration.displayDate : '—'}
            </div>
            <div className="k">
              {celebrationData.nextCelebration
                ? `next: ${celebrationData.nextCelebration.name}`
                : 'no more this year'}
            </div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: 'var(--warn)' }}>
              {celebrationData.nextCelebration ? celebrationData.nextCelebration.daysLeft : '—'}
            </div>
            <div className="k">days to the next one</div>
          </div>
        </div>

        {/* Split: Monthly Chart + Where to Concentrate */}
        <div className="gx-split">
          <div className="gx-cols">
            <div className="gx-colhead">
              <h3>Celebrations due and done each month</h3>
            </div>
            <div style={{ display: 'flex', alignItems: 'flex-end', height: '160px', gap: '8px', padding: '16px 0 0' }}>
              {celebrationData.monthStats.map((m) => (
                <div key={m.short} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%' }}>
                  <div style={{ fontSize: '11px', color: m.missed > 0 ? 'var(--bad)' : 'var(--muted)', marginBottom: '4px' }}>
                    {m.total ? `${m.done}/${m.total}` : ''}
                  </div>
                  <div style={{ flex: 1, width: '100%', maxWidth: '26px', background: 'var(--sunk)', borderRadius: '4px', overflow: 'hidden', display: 'flex', flexDirection: 'column-reverse' }}>
                    {m.done > 0 && (
                      <div style={{ height: `${(m.done / m.total) * 100}%`, background: 'var(--ok)' }} />
                    )}
                    {m.missed > 0 && (
                      <div style={{ height: `${(m.missed / m.total) * 100}%`, background: 'var(--bad)' }} />
                    )}
                  </div>
                  <div style={{ fontSize: '11px', marginTop: '6px', color: m.st === 'current' ? 'var(--accent)' : 'var(--muted)' }}>
                    {m.short}
                  </div>
                </div>
              ))}
            </div>
            <div className="row" style={{ marginTop: '12px', gap: '16px', fontSize: '12px', color: 'var(--muted)' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', background: 'var(--ok)', borderRadius: '2px' }} /> Celebrated
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', background: 'var(--bad)', borderRadius: '2px' }} /> Missed
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '10px', height: '10px', background: 'var(--sunk)', borderRadius: '2px' }} /> Upcoming
              </span>
            </div>
            <p className="hint" style={{ marginTop: '8px' }}>
              Months without a column have no listed day.
            </p>
          </div>

          {/* Right: Where to Concentrate */}
          <div className="gx-focus">
            <h3>WHERE TO CONCENTRATE</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {celebrationData.focusItems.map((item, idx) => (
                <div key={idx} className={`gx-focus-item ${item.cls}`} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <span className={`pill p-${item.cls}`} style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                    {item.tag}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--fg)' }}>
                      {item.text}
                    </div>
                    <div className="hint" style={{ fontSize: '11px', marginTop: '2px' }}>
                      {item.sub}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Collapsible Table */}
        <details
          className="gx-detail"
          open={openSections.days}
          onToggle={(e) => setOpenSections((p) => ({ ...p, days: (e.target as HTMLDetailsElement).open }))}
          style={{ marginTop: '20px' }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>
            All 16 days
          </summary>
          <div className="scroll" style={{ marginTop: '12px' }}>
            <table className="fw-tbl">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Celebration</th>
                  <th>Quarter</th>
                  <th className="n">Reports</th>
                  <th>Departments</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {celebrationData.items.map((x) => (
                  <tr key={x.date}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      {x.displayDate} {x.calYear}
                    </td>
                    <td>{x.name}</td>
                    <td>{x.quarter.replace('Quarter ', 'Q')}</td>
                    <td className="n">
                      <b>{x.t.n}</b>
                    </td>
                    <td style={{ minWidth: '160px' }}>
                      {x.t.depts.length ? x.t.depts.join(', ') : <span className="hint">—</span>}
                    </td>
                    <td>
                      <span className={`pill p-${x.st === 'done' ? 'ok' : x.st === 'upcoming' ? 'neutral' : 'bad'}`}>
                        {x.st === 'done' ? 'Celebrated' : x.st === 'upcoming' ? 'Upcoming' : 'Not celebrated'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      {/* ========================================================= */}
      {/* SECTION 4: NISP STATUS (Screenshot 10)                    */}
      {/* ========================================================= */}
      <section className="box" id="fw-nisp" style={{ marginBottom: '24px' }}>
        <div className="dashhead" style={{ marginBottom: '16px' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>NISP status · {yearLabel}</h2>
            <div className="subhead" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              {nispData.achieved} of 10 achieved
            </div>
          </div>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            National Innovation and Start-up Policy. Every report classified under a NISP item counts here automatically. Confirm each item's status and set a target month in the table; it saves as you go.
          </p>
        </div>

        {/* 4 KPI Tiles */}
        <div className="tiles" style={{ marginBottom: '18px' }}>
          <div className="tile">
            <div className="v" style={{ color: nispData.readinessPct >= 50 ? 'var(--ok)' : 'var(--warn)' }}>
              {nispData.readinessPct}%
            </div>
            <div className="k">readiness (in progress counts half)</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: 'var(--ok)' }}>{nispData.achieved}</div>
            <div className="k">achieved</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: 'var(--warn)' }}>{nispData.openCount}</div>
            <div className="k">still open</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: nispData.overdueCount > 0 ? 'var(--bad)' : 'var(--ok)' }}>
              {nispData.overdueCount}
            </div>
            <div className="k">past their target month</div>
          </div>
        </div>

        {/* Split: Stacked Figure (Overall + Reports/Month + Target Months) + Where to Concentrate */}
        <div className="gx-split">
          <div className="gx-stackfig" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {/* Overall Progress */}
            <div>
              <h3>Overall</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '8px' }}>
                <span style={{ fontSize: '13px', fontWeight: 600 }}>NISP</span>
                <div style={{ flex: 1, height: '18px', background: 'var(--sunk)', borderRadius: '4px', display: 'flex', overflow: 'hidden' }}>
                  <div style={{ width: `${(nispData.achieved / 10) * 100}%`, background: 'var(--ok)' }} />
                  <div style={{ width: `${(nispData.inProgress / 10) * 100}%`, background: 'var(--warn)' }} />
                  <div style={{ width: `${(nispData.notStarted / 10) * 100}%`, background: 'var(--bad)' }} />
                  <div style={{ width: `${(nispData.notApplicable / 10) * 100}%`, background: 'var(--muted)', opacity: 0.5 }} />
                </div>
                <span style={{ fontSize: '12px' }}>{nispData.achieved}/10</span>
              </div>
            </div>

            {/* Reports by month */}
            <div>
              <h3>Reports classified under NISP items per month</h3>
              <div style={{ display: 'flex', alignItems: 'flex-end', height: '120px', gap: '8px', padding: '16px 0 0' }}>
                {nispData.monthlyReports.map((m) => {
                  const h = m.count ? Math.max(8, Math.round((m.count / nispData.maxMonthNisp) * 100)) : 0;
                  return (
                    <div key={m.short} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', height: '100%' }}>
                      <div style={{ fontSize: '11px', color: m.st === 'past' && !m.count ? 'var(--bad)' : 'var(--muted)', marginBottom: '4px' }}>
                        {m.st === 'future' ? '' : m.count}
                      </div>
                      <div style={{ flex: 1, width: '100%', maxWidth: '24px', background: 'var(--sunk)', borderRadius: '4px', overflow: 'hidden', display: 'flex', flexDirection: 'column-reverse' }}>
                        <div style={{ height: `${h}%`, background: 'var(--accent)' }} />
                      </div>
                      <div style={{ fontSize: '11px', marginTop: '6px', color: m.st === 'current' ? 'var(--accent)' : 'var(--muted)' }}>
                        {m.short}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Where to Concentrate */}
          <div className="gx-focus">
            <h3>WHERE TO CONCENTRATE</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {nispData.focusItems.map((item, idx) => (
                <div key={idx} className={`gx-focus-item ${item.cls}`} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <span className={`pill p-${item.cls}`} style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                    {item.tag}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--fg)' }}>
                      {item.text}
                    </div>
                    <div className="hint" style={{ fontSize: '11px', marginTop: '2px' }}>
                      {item.sub}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Collapsible Editable Table */}
        <details
          className="gx-detail"
          open={openSections.nisp}
          onToggle={(e) => setOpenSections((p) => ({ ...p, nisp: (e.target as HTMLDetailsElement).open }))}
          style={{ marginTop: '20px' }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>
            All 10 NISP items · status, target and evidence
          </summary>
          <div className="scroll" style={{ marginTop: '12px' }}>
            <table className="fw-tbl">
              <thead>
                <tr>
                  <th className="n">#</th>
                  <th>Item</th>
                  <th className="n">Reports</th>
                  <th>Status</th>
                  <th>Target month</th>
                  <th>Remarks / evidence</th>
                </tr>
              </thead>
              <tbody>
                {nispData.items.map((x) => (
                  <tr key={x.code}>
                    <td className="n">{x.number}</td>
                    <td>{x.title}</td>
                    <td className="n">
                      <b>{x.t.n}</b>
                      {x.t.depts.length > 0 && <div className="hint">{x.t.depts.join(', ')}</div>}
                    </td>
                    <td>
                      <select
                        className={`vsel v-${
                          x.status === 'Achieved'
                            ? 'ok'
                            : x.status === 'In progress'
                            ? 'warn'
                            : x.status === 'Not applicable'
                            ? 'neutral'
                            : 'bad'
                        }`}
                        value={x.status}
                        onChange={(e) => handleSaveComplianceField(x.code, 'status', e.target.value)}
                      >
                        <option value="Not started">Not started</option>
                        <option value="In progress">In progress</option>
                        <option value="Achieved">Achieved</option>
                        <option value="Not applicable">Not applicable</option>
                      </select>
                      {x.auto && <div className="hint gx-auto">Reports received → counted as In progress</div>}
                    </td>
                    <td>
                      <select
                        className="fw-in gx-tsel"
                        value={x.targetMonth}
                        onChange={(e) => handleSaveComplianceField(x.code, 'target', e.target.value)}
                      >
                        <option value="">No target</option>
                        {academicMonths.map((m) => (
                          <option key={m.key} value={m.key}>
                            {m.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        className="fw-in"
                        defaultValue={x.remarks}
                        onBlur={(e) => handleSaveComplianceField(x.code, 'remarks', e.target.value)}
                        placeholder="Remarks / evidence"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      {/* ========================================================= */}
      {/* SECTION 5: PRESCRIBED R&D ACTIVITIES (Screenshot 11)      */}
      {/* ========================================================= */}
      <section className="box" id="fw-rnd" style={{ marginBottom: '24px' }}>
        <div className="dashhead" style={{ marginBottom: '16px' }}>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h2>Prescribed R&amp;D activities · {yearLabel}</h2>
            <div className="subhead" style={{ color: 'var(--accent)', fontWeight: 600 }}>
              {rndData.doneCount} of 18 done
            </div>
          </div>
          <p className="hint" style={{ margin: '4px 0 0' }}>
            The 18 prescribed R&amp;D activities in 8 sub-themes. An activity is done once a department submits a report with it chosen as the Activity type.
          </p>
        </div>

        {/* 4 KPI Tiles */}
        <div className="tiles" style={{ marginBottom: '18px' }}>
          <div className="tile">
            <div className="v">{rndData.doneCount}/18</div>
            <div className="k">activities done</div>
          </div>
          <div className="tile">
            <div className="v">{rndData.themesCovered}/{rndData.totalThemes}</div>
            <div className="k">sub-themes covered</div>
          </div>
          <div className="tile">
            <div className="v" style={{ color: rndData.behindPace > 0 ? 'var(--bad)' : 'var(--ok)' }}>
              {rndData.behindPace}
            </div>
            <div className="k">behind the pace for this point of the year</div>
          </div>
          <div className="tile">
            <div className="v">{rndData.contributingDepts}/{totalDepts}</div>
            <div className="k">departments contributing</div>
          </div>
        </div>

        {/* Split: Stacked Figure + Where to Concentrate */}
        <div className="gx-split">
          <div className="gx-stackfig" style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <div>
              <h3>Done by sub-theme</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '10px' }}>
                {rndData.themeStats.map((th) => {
                  const pct = Math.round((th.done / th.total) * 100);
                  return (
                    <div key={th.subTheme} style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <span style={{ width: '140px', fontSize: '12px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={th.subTheme}>
                        {th.subTheme}
                      </span>
                      <div style={{ flex: 1, height: '14px', background: 'var(--sunk)', borderRadius: '4px', overflow: 'hidden' }}>
                        <div style={{ width: `${pct}%`, height: '100%', background: th.done > 0 ? 'var(--ok)' : 'var(--bad)' }} />
                      </div>
                      <span style={{ fontSize: '11px', minWidth: '28px', textAlign: 'right' }}>
                        {th.done}/{th.total}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Where to Concentrate */}
          <div className="gx-focus">
            <h3>WHERE TO CONCENTRATE</h3>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
              {rndData.focusItems.map((item, idx) => (
                <div key={idx} className={`gx-focus-item ${item.cls}`} style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}>
                  <span className={`pill p-${item.cls}`} style={{ fontSize: '11px', whiteSpace: 'nowrap' }}>
                    {item.tag}
                  </span>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--fg)' }}>
                      {item.text}
                    </div>
                    <div className="hint" style={{ fontSize: '11px', marginTop: '2px' }}>
                      {item.sub}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Collapsible Table */}
        <details
          className="gx-detail"
          open={openSections.rnd}
          onToggle={(e) => setOpenSections((p) => ({ ...p, rnd: (e.target as HTMLDetailsElement).open }))}
          style={{ marginTop: '20px' }}
        >
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--accent)' }}>
            All 18 R&amp;D activities
          </summary>
          <div className="scroll" style={{ marginTop: '12px' }}>
            <table className="fw-tbl">
              <thead>
                <tr>
                  <th className="n">#</th>
                  <th>Activity</th>
                  <th>Level / duration</th>
                  <th className="n">Reports</th>
                  <th>Departments</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rndData.items.map((x) => (
                  <tr key={x.code}>
                    <td className="n">{x.idx}</td>
                    <td>
                      {x.title}
                      <div className="hint">{x.description}</div>
                    </td>
                    <td>{x.duration}</td>
                    <td className="n">
                      <b>{x.t.n}</b>
                    </td>
                    <td style={{ minWidth: '160px' }}>
                      {x.t.depts.length ? x.t.depts.join(', ') : <span className="hint">—</span>}
                    </td>
                    <td>
                      <span className={`pill p-${x.done ? 'ok' : 'bad'}`}>
                        {x.done ? 'Done' : 'Not done'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>
    </div>
  );
};
