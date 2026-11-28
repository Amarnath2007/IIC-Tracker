import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { DashboardTab } from './coordinator/DashboardTab';
import { ReportsTab } from './coordinator/ReportsTab';
import { SummaryTab } from './coordinator/SummaryTab';
import { QueriesTab } from './coordinator/QueriesTab';
import { DepartmentsTab } from './coordinator/DepartmentsTab';
import { EmailsTab } from './coordinator/EmailsTab';
import {
  supabase,
  IS_TEST_MODE,
  MOCK_DEPTS,
  MOCK_REPORTS,
  MOCK_QUERIES,
  MOCK_COMPLIANCE,
  STORAGE_BUCKET,
} from '@/services/supabase';
import type { Report, Department, QueryItem, ComplianceItem } from '@/types';
import { getFriendlyErrorMessage } from '@/utils/common';

type ActiveTab = 'dashboard' | 'reports' | 'summary' | 'queries' | 'departments' | 'emails';

export const CoordinatorPortal: React.FC = () => {
  // Auth state
  const [session, setSession] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState('iic@psgcas.ac.in');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  // Active section
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');

  // Data state
  const [reports, setReports] = useState<Report[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [queries, setQueries] = useState<QueryItem[]>([]);
  const [compliance, setCompliance] = useState<Record<string, ComplianceItem>>({});
  const [dataLoading, setDataLoading] = useState(false);

  // Helper to verify admin status via RPC or public.admins table
  const checkAdminAccess = async (userEmail?: string): Promise<boolean> => {
    try {
      const { data: isAdmin, error: rpcErr } = await supabase.rpc('is_admin');
      if (!rpcErr && isAdmin) return true;
    } catch {}

    if (userEmail) {
      try {
        const { data: adminRows } = await supabase
          .from('admins')
          .select('email')
          .eq('email', userEmail.trim().toLowerCase());
        if (adminRows && adminRows.length > 0) return true;
      } catch {}
    }
    return false;
  };

  // Initial Auth Check
  useEffect(() => {
    async function checkAuth() {
      setAuthChecking(true);
      if (IS_TEST_MODE) {
        setSession({ user: { email: 'iic@psgcas.ac.in' } });
        setAuthChecking(false);
        return;
      }

      try {
        const { data } = await supabase.auth.getSession();
        if (data && data.session) {
          const authorized = await checkAdminAccess(data.session.user?.email);
          if (authorized) {
            setSession(data.session);
          } else {
            await supabase.auth.signOut();
            setSession(null);
          }
        }
      } catch (err) {
        console.warn('Session check warning:', err);
      } finally {
        setAuthChecking(false);
      }
    }
    checkAuth();

    const { data: authListener } = supabase.auth.onAuthStateChange(async (event, s) => {
      if (event === 'SIGNED_OUT') {
        setSession(null);
      } else if (event === 'SIGNED_IN' && s && !IS_TEST_MODE) {
        const authorized = await checkAdminAccess(s.user?.email);
        if (authorized) setSession(s);
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Fetch Master Data
  const loadAllData = useCallback(async () => {
    setDataLoading(true);

    if (IS_TEST_MODE) {
      setReports(MOCK_REPORTS);
      setDepartments(MOCK_DEPTS);
      setQueries(MOCK_QUERIES);
      setCompliance(MOCK_COMPLIANCE);
      setDataLoading(false);
      return;
    }

    try {
      const [rRes, dRes, qRes, cRes] = await Promise.all([
        supabase.from('reports').select('*').order('created_at', { ascending: false }),
        supabase.from('departments').select('*'),
        supabase.from('queries').select('*').order('created_at', { ascending: false }),
        supabase.from('compliance').select('*'),
      ]);

      if (rRes.data) setReports(rRes.data);
      if (dRes.data) setDepartments(dRes.data);
      if (qRes.data) setQueries(qRes.data);
      if (cRes.data) {
        setCompliance(Object.fromEntries(cRes.data.map((x) => [x.id, x])));
      }
    } catch (err) {
      console.warn('Data load warning:', err);
    } finally {
      setDataLoading(false);
    }
  }, []);

  // When signed in, load data & set up realtime listeners
  useEffect(() => {
    if (!session) return;
    loadAllData();

    if (IS_TEST_MODE) return;

    const channel = supabase
      .channel('iic-reports-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'reports' }, () => {
        loadAllData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'queries' }, () => {
        loadAllData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [session, loadAllData]);

  // Sign In Handler
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError('');
    setLoginLoading(true);

    if (IS_TEST_MODE) {
      setSession({
        user: { email: loginEmail || 'iic@psgcas.ac.in' },
      });
      setLoginLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: loginEmail.trim(),
        password: loginPassword,
      });

      if (error) throw error;

      const authorized = await checkAdminAccess(loginEmail);
      if (!authorized) {
        await supabase.auth.signOut();
        throw new Error('This account is not on the authorized CII&E coordinator roster.');
      }

      setSession(data.session);
    } catch (err: any) {
      console.error('Login error:', err);
      setLoginError(getFriendlyErrorMessage(err));
    } finally {
      setLoginLoading(false);
    }
  };

  const handleLogout = async () => {
    if (IS_TEST_MODE) {
      setSession(null);
      return;
    }
    await supabase.auth.signOut();
    setSession(null);
  };

  // Report Actions
  const handleUpdateReport = async (id: string, updates: Partial<Report>) => {
    setReports((prev) => prev.map((r) => (r.id === id ? { ...r, ...updates } : r)));

    if (IS_TEST_MODE) return;

    try {
      const { error } = await supabase.from('reports').update(updates).eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Update report error:', err);
      loadAllData();
    }
  };

  const handleDeleteReport = async (report: Report) => {
    if (!window.confirm(`Are you sure you want to delete "${report.title}"?`)) return;

    setReports((prev) => prev.filter((r) => r.id !== report.id));

    if (IS_TEST_MODE) return;

    try {
      if (report.file_path && !report.drive_id) {
        await supabase.storage.from(STORAGE_BUCKET).remove([report.file_path]);
      }
      const { error } = await supabase.from('reports').delete().eq('id', report.id);
      if (error) throw error;
    } catch (err) {
      console.error('Delete report error:', err);
      loadAllData();
    }
  };

  // Query Actions
  const handleUpdateQuery = async (id: string, updates: Partial<QueryItem>) => {
    setQueries((prev) => prev.map((q) => (q.id === id ? { ...q, ...updates } : q)));

    if (IS_TEST_MODE) return;

    try {
      const { error } = await supabase.from('queries').update(updates).eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Update query error:', err);
      loadAllData();
    }
  };

  const handleDeleteQuery = async (id: string) => {
    if (!window.confirm('Delete this inquiry?')) return;

    setQueries((prev) => prev.filter((q) => q.id !== id));

    if (IS_TEST_MODE) return;

    try {
      const { error } = await supabase.from('queries').delete().eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Delete query error:', err);
      loadAllData();
    }
  };

  // Department Actions
  const handleAddDepartment = async (dept: Omit<Department, 'id'>) => {
    const tempId = crypto.randomUUID();
    const newDept: Department = { id: tempId, ...dept };
    setDepartments((prev) => [...prev, newDept]);

    if (IS_TEST_MODE) return;

    try {
      const { data, error } = await supabase.from('departments').insert(dept).select().single();
      if (error) throw error;
      if (data) {
        setDepartments((prev) => prev.map((d) => (d.id === tempId ? data : d)));
      }
    } catch (err) {
      console.error('Add department error:', err);
      loadAllData();
    }
  };

  const handleBulkAddDepartments = async (depts: Array<Omit<Department, 'id'>>) => {
    if (IS_TEST_MODE) {
      const added = depts.map((d) => ({ id: crypto.randomUUID(), ...d }));
      setDepartments((prev) => [...prev, ...added]);
      return;
    }

    try {
      const { error } = await supabase.from('departments').insert(depts);
      if (error) throw error;
      loadAllData();
    } catch (err) {
      console.error('Bulk add error:', err);
    }
  };

  const handleUpdateDepartment = async (id: string, updates: Partial<Department>) => {
    setDepartments((prev) => prev.map((d) => (d.id === id ? { ...d, ...updates } : d)));

    if (IS_TEST_MODE) return;

    try {
      const { error } = await supabase.from('departments').update(updates).eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Update dept error:', err);
      loadAllData();
    }
  };

  const handleDeleteDepartment = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this department?')) return;

    setDepartments((prev) => prev.filter((d) => d.id !== id));

    if (IS_TEST_MODE) return;

    try {
      const { error } = await supabase.from('departments').delete().eq('id', id);
      if (error) throw error;
    } catch (err) {
      console.error('Delete dept error:', err);
      loadAllData();
    }
  };

  // Update compliance record (for NISP/NIRF)
  const handleUpdateCompliance = (compKey: string, updates: Partial<ComplianceItem>) => {
    setCompliance((prev) => ({
      ...prev,
      [compKey]: {
        ...(prev[compKey] || { id: compKey, code: compKey.split(':')[1], year: Number(compKey.split(':')[0]) }),
        ...updates,
      },
    }));
  };

  // Copy department submission link
  const handleCopyLink = () => {
    const url = `${window.location.origin}/submit`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  // Unread badge count
  const unreadReportsCount = useMemo(() => {
    return reports.filter((r) => !r.seen_at).length;
  }, [reports]);

  // Open queries badge count
  const openQueriesCount = useMemo(() => {
    return queries.filter((q) => q.status !== 'Resolved').length;
  }, [queries]);

  // Loading state
  if (authChecking) {
    return (
      <div className="wrap" style={{ textAlign: 'center', paddingTop: '80px' }}>
        <p className="hint">Initializing coordinator portal…</p>
      </div>
    );
  }

  // Not signed in: Login screen matching legacy-backup/index.html
  if (!session) {
    return (
      <div className="wrap">
        <header className="masthead">
          <div className="brand">
            <div className="college">PSG College of Arts &amp; Science</div>
            <div className="centre">Centre for Innovation, Incubation &amp; Entrepreneurship</div>
            <h1>IIC REPORT TRACKER</h1>
          </div>
        </header>

        <section id="loginArea" style={{ marginTop: '30px' }}>
          <form className="box login" id="loginForm" onSubmit={handleLogin} noValidate>
            <h2>Coordinator sign in</h2>
            <p className="hint">
              Departments submit reports at the <a href="/submit">submission page</a>. This page is
              for the CII&amp;E team.
            </p>
            <label>
              Email
              <input
                id="l_email"
                type="email"
                autoComplete="username"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                required
              />
            </label>
            <label>
              Password
              <input
                id="l_pass"
                type="password"
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                required
              />
            </label>
            <div className="row" style={{ marginTop: '16px' }}>
              <button className="btn" type="submit" id="l_btn" disabled={loginLoading}>
                {loginLoading ? 'Signing in…' : 'Sign in'}
              </button>
              {loginError && (
                <span className="msg err" id="l_msg" role="status">
                  {loginError}
                </span>
              )}
            </div>
          </form>
        </section>
      </div>
    );
  }

  // Signed in: Main Tracker with Horizontal Tabs (Screenshot 3)
  return (
    <div className="wrap">
      {/* Centered Masthead with Coordinator Userbar */}
      <header className="masthead">
        <div className="brand">
          <div className="college">PSG College of Arts &amp; Science</div>
          <div className="centre">Centre for Innovation, Incubation &amp; Entrepreneurship</div>
          <h1>IIC REPORT TRACKER</h1>
        </div>
        <div className="userbar" id="userbar">
          <span id="who">{session.user?.email || 'iic@psgcas.ac.in'}</span>
          <button className="btn ghost small" type="button" id="logout" onClick={handleLogout}>
            Sign out
          </button>
        </div>
      </header>

      {/* Admin Area */}
      <div id="adminArea">
        {/* Green Sharebar (.sharebar from Screenshot 3) */}
        <div className="sharebar">
          <div className="linkbox">
            <span className="hint" style={{ margin: 0 }}>
              <b>Department submission link:</b>
            </span>
            <code id="subLink">
              {typeof window !== 'undefined' ? `${window.location.origin}/submit` : 'https://iicactivitytracker.netlify.app/submit'}
            </code>
            <button className="btn ghost small" type="button" id="copyLink" onClick={handleCopyLink}>
              {copiedLink ? 'Copied!' : 'Copy link'}
            </button>
          </div>
          <a className="btn ghost small" id="openSubmit" href="/submit" target="_blank" rel="noopener">
            Open submission page
          </a>
          <a
            className="btn ghost small"
            href="/submit"
            target="_blank"
            rel="noopener"
            title="Opens the submission page in coordinator mode: the 10-day deadline doesn't apply"
          >
            Add a previous month's report
          </a>
        </div>

        {/* Horizontal Navigation Tabs (Screenshot 3) */}
        <nav role="tablist">
          <button
            role="tab"
            data-tab="dash"
            aria-selected={activeTab === 'dashboard'}
            onClick={() => setActiveTab('dashboard')}
          >
            Dashboard
          </button>
          <button
            role="tab"
            data-tab="reports"
            aria-selected={activeTab === 'reports'}
            onClick={() => setActiveTab('reports')}
          >
            All reports{' '}
            {unreadReportsCount > 0 && (
              <span className="badge" id="rBadge" title="Unread reports">
                {unreadReportsCount}
              </span>
            )}
          </button>
          <button
            role="tab"
            data-tab="summary"
            aria-selected={activeTab === 'summary'}
            onClick={() => setActiveTab('summary')}
          >
            Summary
          </button>
          <button
            role="tab"
            data-tab="queries"
            aria-selected={activeTab === 'queries'}
            onClick={() => setActiveTab('queries')}
          >
            Queries{' '}
            {openQueriesCount > 0 && (
              <span className="badge" id="qBadge">
                {openQueriesCount}
              </span>
            )}
          </button>
          <button
            role="tab"
            data-tab="depts"
            aria-selected={activeTab === 'departments'}
            onClick={() => setActiveTab('departments')}
          >
            Departments &amp; faculty
          </button>
          <button
            role="tab"
            data-tab="emails"
            aria-selected={activeTab === 'emails'}
            onClick={() => setActiveTab('emails')}
          >
            Emails
          </button>
        </nav>

        {/* Active Tab Views */}
        {activeTab === 'dashboard' && (
          <DashboardTab
            reports={reports}
            departments={departments}
            compliance={compliance}
            onUpdateCompliance={handleUpdateCompliance}
          />
        )}

        {activeTab === 'reports' && (
          <ReportsTab
            reports={reports}
            departments={departments}
            onUpdateReport={handleUpdateReport}
            onDeleteReport={handleDeleteReport}
            onRefresh={loadAllData}
          />
        )}

        {activeTab === 'summary' && (
          <SummaryTab
            reports={reports}
            departments={departments}
            onUpdateReport={handleUpdateReport}
            onDeleteReport={handleDeleteReport}
          />
        )}

        {activeTab === 'queries' && (
          <QueriesTab
            queries={queries}
            departments={departments}
            onUpdateQuery={handleUpdateQuery}
            onDeleteQuery={handleDeleteQuery}
            onRefresh={loadAllData}
          />
        )}

        {activeTab === 'departments' && (
          <DepartmentsTab
            departments={departments}
            onAddDepartment={handleAddDepartment}
            onBulkAddDepartments={handleBulkAddDepartments}
            onUpdateDepartment={handleUpdateDepartment}
            onDeleteDepartment={handleDeleteDepartment}
          />
        )}

        {activeTab === 'emails' && (
          <EmailsTab departments={departments} reports={reports} />
        )}
      </div>
    </div>
  );
};
