import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  LayoutDashboard,
  FileText,
  Table as TableIcon,
  MessageSquare,
  Building2,
  Mail,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Lock,
  Loader2,
  AlertCircle,
  Sparkles,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { Header } from '@/components/common/Header';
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
  const [loginEmail, setLoginEmail] = useState('ecell@psgcas.ac.in');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);
  const [loginError, setLoginError] = useState('');

  // Active section
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
        setSession({ user: { email: 'coordinator.demo@psgcas.ac.in' } });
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

    // Real-time updates for reports and queries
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
        user: { email: loginEmail || 'coordinator.demo@psgcas.ac.in' },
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

      // Verify admin authorization via RPC or public.admins table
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

  // Unread badge count
  const unreadReportsCount = useMemo(() => {
    return reports.filter((r) => !r.seen_at).length;
  }, [reports]);

  // Open queries badge count
  const openQueriesCount = useMemo(() => {
    return queries.filter((q) => q.status !== 'Resolved').length;
  }, [queries]);

  // Auth checking loading indicator
  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#F5F9F6] flex items-center justify-center p-4">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-[#198754] mx-auto mb-3" />
          <p className="text-xs font-semibold text-[#64756B]">Initializing coordinator portal…</p>
        </div>
      </div>
    );
  }

  // Not signed in: Login Screen
  if (!session) {
    return (
      <div className="min-h-screen bg-[#F5F9F6] flex flex-col justify-between">
        <Header variant="department" isTestMode={IS_TEST_MODE} />

        <div className="flex-1 flex items-center justify-center p-4 my-8">
          <div className="bg-white rounded-3xl p-7 sm:p-9 max-w-md w-full border border-[#DFEAE2] shadow-xl">
            <div className="text-center mb-6">
              <div className="w-14 h-14 bg-[#DDF3E8] rounded-2xl p-2 border border-[#BCE5D2] shadow-sm flex items-center justify-center mx-auto mb-4">
                <img src="/psgcas.png" alt="PSGCAS" className="w-full h-full object-contain" />
              </div>
              <h2 className="text-xl font-bold text-[#1C3027]">Coordinator Portal Sign In</h2>
              <p className="text-xs text-[#64756B] mt-1">
                Authorized access for CII&amp;E Innovation Council Administrators
              </p>
            </div>

            {loginError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{loginError}</span>
              </div>
            )}

            {IS_TEST_MODE && (
              <div className="mb-4 p-3 rounded-xl bg-[#DDF3E8] border border-[#BCE5D2] text-[#145A42] text-xs flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#198754] shrink-0" />
                <span>Test Mode active: click Sign In with any credentials to explore.</span>
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#1C3027] mb-1">Email Address</label>
                <input
                  type="email"
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="coordinator@psgcas.ac.in"
                  className="w-full border border-[#DFEAE2] rounded-xl p-3 text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42]"
                  required={!IS_TEST_MODE}
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1C3027] mb-1">Password</label>
                <input
                  type="password"
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full border border-[#DFEAE2] rounded-xl p-3 text-[#1C3027] focus:outline-none focus:ring-2 focus:ring-[#198754] focus:border-[#145A42]"
                  required={!IS_TEST_MODE}
                />
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm text-white bg-[#145A42] hover:bg-[#198754] shadow-md hover:shadow-lg transition-all disabled:opacity-50"
              >
                {loginLoading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Signing in…</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4" />
                    <span>Sign In to Coordinator Portal</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>

        <footer className="py-4 text-center text-xs text-[#64756B] border-t border-[#DFEAE2] bg-white">
          PSG College of Arts &amp; Science · Centre for Innovation, Incubation &amp; Entrepreneurship
        </footer>
      </div>
    );
  }

  // Navigation Items
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'reports', label: 'All Reports', icon: FileText, badge: unreadReportsCount },
    { id: 'summary', label: 'Summary', icon: TableIcon },
    { id: 'queries', label: 'Queries', icon: MessageSquare, badge: openQueriesCount },
    { id: 'departments', label: 'Departments & Faculty', icon: Building2 },
    { id: 'emails', label: 'Emails', icon: Mail },
  ];

  return (
    <div className="min-h-screen bg-[#F5F9F6] overflow-x-hidden">
      {/* Mobile Drawer Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar - Deep Forest Green (#145A42) - Fixed Position */}
      <aside
        className={`fixed top-0 left-0 h-screen bg-[#145A42] border-r border-[#0E3F2E] text-white flex flex-col justify-between overflow-y-auto transition-all duration-300 z-50 lg:z-30 shadow-lg lg:shadow-none ${
          mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full lg:translate-x-0'
        } ${sidebarCollapsed ? 'lg:w-20' : 'lg:w-64'}`}
      >
        <div className="p-4 space-y-6">
          {/* Sidebar Top: PSGCAS & IIC Branding */}
          <div className="space-y-4">
            {/* PSGCAS */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs">
                  <img src="/psgcas.png" alt="PSGCAS" className="w-full h-full object-contain" />
                </div>
                {(!sidebarCollapsed || mobileMenuOpen) && (
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold tracking-tight text-white leading-tight truncate">
                      PSGCAS
                    </h2>
                    <p className="text-[10px] text-[#DDF3E8]/80 truncate">
                      PSG College of Arts &amp; Science
                    </p>
                  </div>
                )}
              </div>
              {/* Mobile Close Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="lg:hidden p-1.5 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* IIC */}
            <div className="flex items-center gap-3 pt-1 border-t border-white/10">
              <div className="w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 shadow-xs">
                <img src="/IIC.png" alt="IIC" className="w-full h-full object-contain" />
              </div>
              {(!sidebarCollapsed || mobileMenuOpen) && (
                <div className="min-w-0">
                  <h3 className="text-xs font-bold text-white tracking-tight leading-tight truncate">
                    IIC Report Tracker
                  </h3>
                  <p className="text-[10px] text-[#DDF3E8]/80 truncate">
                    CII&amp;E
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Navigation Links */}
          <nav className="space-y-1.5 pt-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id as ActiveTab);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-[#198754] text-white shadow-md'
                      : 'text-white/80 hover:bg-white/10 hover:text-white'
                  }`}
                  title={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {(!sidebarCollapsed || mobileMenuOpen) && (
                    <span className="flex-1 text-left truncate">{item.label}</span>
                  )}
                  {item.badge != null && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isActive
                          ? 'bg-[#DDF3E8] text-[#145A42]'
                          : 'bg-[#198754] text-white'
                      } ${sidebarCollapsed && !mobileMenuOpen ? 'absolute top-1 right-1' : 'ml-auto'}`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Bottom: Coordinator Profile + Collapse Toggle */}
        <div className="p-3 border-t border-white/10 space-y-2">
          {/* Profile Card */}
          <div className="bg-black/20 rounded-xl p-2.5 flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-[#198754] text-white font-bold flex items-center justify-center text-xs shrink-0 shadow-xs">
              C
            </div>
            {(!sidebarCollapsed || mobileMenuOpen) && (
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">Coordinator</p>
                <p className="text-[10px] text-[#DDF3E8]/80 truncate">CII&amp;E - PSGCAS</p>
              </div>
            )}
          </div>

          {/* Toggle sidebar button (desktop only) */}
          <button
            type="button"
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="hidden lg:flex w-full items-center justify-center py-1.5 text-xs text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? (
              <ChevronRight className="w-4 h-4" />
            ) : (
              <div className="flex items-center gap-1.5 text-[11px]">
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Collapse menu</span>
              </div>
            )}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div
        className={`flex-1 flex flex-col min-w-0 min-h-screen transition-all duration-300 ${
          sidebarCollapsed ? 'lg:ml-20' : 'lg:ml-64'
        }`}
      >
        {/* Top Header */}
        <header className="bg-white border-b border-[#DFEAE2] sticky top-0 z-20 shadow-xs">
          <div className="w-full px-5 sm:px-8 lg:px-9 h-[90px] flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-5 min-w-0">
              {/* Mobile Menu Hamburger Button */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-1 sm:-ml-2 rounded-xl text-[#145A42] hover:bg-[#DDF3E8] transition-colors focus:outline-hidden"
                aria-label="Open navigation menu"
              >
                <Menu className="w-6 h-6" />
              </button>

              <div className="w-12 h-12 sm:w-[52px] sm:h-[52px] rounded-2xl bg-[#DDF3E8] p-2 flex items-center justify-center shrink-0 border border-[#BCE5D2] shadow-xs">
                <img src="/IIC.png" alt="IIC Logo" className="w-full h-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h1 className="text-lg sm:text-[23px] font-bold text-[#1C3027] tracking-tight leading-tight">
                    IIC Report Tracker
                  </h1>
                  {IS_TEST_MODE && (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[#DDF3E8] text-[#145A42] border border-[#BCE5D2]">
                      TEST MODE
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-[14.5px] text-[#64756B] leading-normal mt-0.5 truncate sm:overflow-visible">
                  Centre for Innovation, Incubation &amp; Entrepreneurship (CII&amp;E)
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-3.5 shrink-0">
              <a
                href="/submit"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden md:inline-flex items-center gap-1.5 text-xs font-semibold text-[#145A42] bg-[#F5F9F6] hover:bg-[#DDF3E8] px-3.5 py-2 rounded-xl border border-[#DFEAE2] transition-colors shadow-xs"
              >
                <span>Submission Form</span>
              </a>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 px-3.5 py-2 rounded-xl transition-colors shadow-xs"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </div>
          </div>
        </header>

        {/* Tab Content Body */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-7 sm:pt-9 pb-10 bg-[#F5F9F6]">
          {activeTab === 'dashboard' && (
            <DashboardTab
              reports={reports}
              departments={departments}
              compliance={compliance}
            />
          )}

          {activeTab === 'reports' && (
            <ReportsTab
              reports={reports}
              onUpdateReport={handleUpdateReport}
              onDeleteReport={handleDeleteReport}
            />
          )}

          {activeTab === 'summary' && (
            <SummaryTab reports={reports} departments={departments} />
          )}

          {activeTab === 'queries' && (
            <QueriesTab
              queries={queries}
              onUpdateQuery={handleUpdateQuery}
              onDeleteQuery={handleDeleteQuery}
            />
          )}

          {activeTab === 'departments' && (
            <DepartmentsTab
              departments={departments}
              reports={reports}
              onAddDepartment={handleAddDepartment}
              onBulkAddDepartments={handleBulkAddDepartments}
              onUpdateDepartment={handleUpdateDepartment}
              onDeleteDepartment={handleDeleteDepartment}
            />
          )}

          {activeTab === 'emails' && <EmailsTab />}
        </main>
      </div>
    </div>
  );
};
