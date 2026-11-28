import React, { useState, useEffect } from 'react';
import {
  Mail,
  Send,
  Bell,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Clock,
  Shield,
  Loader2
} from 'lucide-react';
import type { EmailSettings, EmailLogItem } from '@/types';
import { formatDateTime } from '@/utils/common';
import { supabase, IS_TEST_MODE } from '@/services/supabase';

const KIND_LABELS: Record<string, string> = {
  submitted: 'Acknowledgement',
  status: 'Verification Result',
  reminder: 'Monthly Reminder',
  reminder_summary: 'Reminder Summary',
  test: 'Test Email',
};

export const EmailsTab: React.FC = () => {
  const [settings, setSettings] = useState<EmailSettings>({
    webhook_url: '',
    secret: '',
    admin_email: '',
    site_url: window.location.origin,
    reminders_enabled: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const [sendingTest, setSendingTest] = useState(false);
  const [testMessage, setTestMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const [sendingReminders, setSendingReminders] = useState(false);
  const [isArmed, setIsArmed] = useState(false);
  const [reminderMessage, setReminderMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [copiedSecret, setCopiedSecret] = useState(false);

  // Load Settings and Email Log
  const loadEmailData = async () => {
    setLoading(true);

    if (IS_TEST_MODE) {
      setSettings({
        secret: 'mock-psgcas-secret-key-12345',
        webhook_url: 'https://script.google.com/macros/s/AKfycbx_mock_deployment_id/exec',
        admin_email: 'coordinator@psgcas.ac.in',
        site_url: window.location.origin,
        reminders_enabled: true,
      });

      setLogs([
        {
          id: 'log-1',
          created_at: new Date(Date.now() - 3600000 * 2).toISOString(),
          kind: 'submitted',
          recipients: ['kannan@psgcas.ac.in', 'coordinator@psgcas.ac.in'],
          summary: 'Acknowledgement sent for "Workshop on Problem Solving and Ideation Techniques"',
          status_code: 200,
        },
        {
          id: 'log-2',
          created_at: new Date(Date.now() - 86400000).toISOString(),
          kind: 'status',
          recipients: ['balakrishnan@psgcas.ac.in'],
          summary: 'Correction requested for "Outreach Program on Innovation in Schools"',
          status_code: 200,
        },
        {
          id: 'log-3',
          created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
          kind: 'reminder',
          recipients: ['anand@psgcas.ac.in', 'priya@psgcas.ac.in'],
          summary: 'Monthly reminder sent to 12 pending departments',
          status_code: 200,
        },
      ]);
      setLoading(false);
      return;
    }

    try {
      const { data: sData, error: sErr } = await supabase.rpc('admin_mail_settings');
      if (!sErr && sData) {
        setSettings({
          secret: sData.secret || '',
          webhook_url: sData.webhook_url || '',
          admin_email: sData.admin_email || '',
          site_url: sData.site_url || window.location.origin,
          reminders_enabled: !!sData.reminders_enabled,
        });
      }

      await loadEmailLogs();
    } catch (err) {
      console.warn('Error loading email settings:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadEmailLogs = async () => {
    setLoadingLogs(true);
    try {
      const { data, error } = await supabase.rpc('admin_email_log', { p_limit: 100 });
      if (!error && data) {
        setLogs(data);
      }
    } catch (err) {
      console.warn('Error loading logs:', err);
    } finally {
      setLoadingLogs(false);
    }
  };

  useEffect(() => {
    loadEmailData();
  }, []);

  const handleCopySecret = () => {
    if (!settings.secret) return;
    navigator.clipboard.writeText(settings.secret);
    setCopiedSecret(true);
    setTimeout(() => setCopiedSecret(false), 2000);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);

    if (IS_TEST_MODE) {
      await new Promise((r) => setTimeout(r, 400));
      setSaveMessage({ text: 'Settings saved in test mode.', type: 'ok' });
      setSaving(false);
      return;
    }

    try {
      const { error } = await supabase.rpc('admin_save_mail_settings', {
        p_url: settings.webhook_url?.trim(),
        p_admin_email: settings.admin_email?.trim(),
        p_site_url: settings.site_url?.trim().replace(/\/+$/, ''),
        p_reminders: settings.reminders_enabled,
      });

      if (error) throw error;
      setSaveMessage({ text: 'Email integration settings saved successfully.', type: 'ok' });
    } catch (err: any) {
      setSaveMessage({ text: err.message || 'Failed to save settings.', type: 'err' });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTestEmail = async () => {
    setSendingTest(true);
    setTestMessage(null);

    if (IS_TEST_MODE) {
      await new Promise((r) => setTimeout(r, 600));
      setTestMessage({
        text: `Test Mode: Simulated test email sent to ${settings.admin_email || 'coordinator email'}.`,
        type: 'ok',
      });
      setSendingTest(false);
      return;
    }

    try {
      const { error } = await supabase.rpc('admin_send_test_email');
      if (error) throw error;
      setTestMessage({
        text: `Test email handed over. Check ${settings.admin_email} and the log below.`,
        type: 'ok',
      });
      setTimeout(loadEmailLogs, 3000);
    } catch (err: any) {
      setTestMessage({ text: err.message || 'Failed to dispatch test email.', type: 'err' });
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendReminders = async () => {
    if (!isArmed) {
      setIsArmed(true);
      setTimeout(() => setIsArmed(false), 5000);
      return;
    }

    setIsArmed(false);
    setSendingReminders(true);
    setReminderMessage(null);

    if (IS_TEST_MODE) {
      await new Promise((r) => setTimeout(r, 700));
      setReminderMessage({
        text: 'Test Mode: Simulated reminders dispatched to 12 pending departments.',
        type: 'ok',
      });
      setSendingReminders(false);
      return;
    }

    try {
      const { data, error } = await supabase.rpc('admin_send_reminders_now');
      if (error) throw error;
      setReminderMessage({
        text: data
          ? `Reminders sent to ${data} department(s). Summary sent to coordinator.`
          : 'All departments have submitted! Summary email sent.',
        type: 'ok',
      });
      setTimeout(loadEmailLogs, 3000);
    } catch (err: any) {
      setReminderMessage({ text: err.message || 'Error sending reminders.', type: 'err' });
    } finally {
      setSendingReminders(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Settings Card (2 Cols) */}
        <div className="lg:col-span-2 bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs">
          <div className="flex items-center gap-2 mb-4 pb-3 border-b border-[#DFEAE2]">
            <Mail className="w-5 h-5 text-[#198754]" />
            <h3 className="text-base font-bold text-[#145A42]">
              Google Apps Script Email Webhook Settings
            </h3>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-4 text-xs">
            {saveMessage && (
              <div
                className={`p-3 rounded-xl flex items-center gap-2 ${
                  saveMessage.type === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                    : 'bg-rose-50 text-rose-800 border border-rose-200'
                }`}
              >
                {saveMessage.type === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-rose-600" />
                )}
                <span>{saveMessage.text}</span>
              </div>
            )}

            {/* Secret key */}
            <div className="p-3 rounded-xl bg-[#F5F9F6] border border-slate-200 flex items-center justify-between">
              <div>
                <span className="text-[11px] text-[#64756B] block">Webhook Secret Key</span>
                <code className="text-xs font-mono font-bold text-[#145A42]">
                  {settings.secret || '—'}
                </code>
              </div>
              <button
                type="button"
                onClick={handleCopySecret}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-white border border-[#DFEAE2] hover:bg-[#F5F9F6] text-[#145A42] transition-colors"
              >
                {copiedSecret ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSecret ? 'Copied' : 'Copy'}</span>
              </button>
            </div>

            {/* Apps Script URL */}
            <div>
              <label className="block font-semibold text-[#1C3027] mb-1">
                Google Apps Script Webhook URL
              </label>
              <input
                type="url"
                value={settings.webhook_url}
                onChange={(e) => setSettings({ ...settings, webhook_url: e.target.value })}
                placeholder="https://script.google.com/macros/s/…/exec"
                className="w-full border border-[#DFEAE2] rounded-lg p-2.5 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-[#198754]"
              />
              <p className="text-[11px] text-[#64756B] mt-1">
                Deploys mail notifications and synchronizes reports to Google Drive.
              </p>
            </div>

            {/* Coordinator Admin Email */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-semibold text-[#1C3027] mb-1">
                  Coordinator Email (Notifications &amp; Digests)
                </label>
                <input
                  type="email"
                  value={settings.admin_email}
                  onChange={(e) => setSettings({ ...settings, admin_email: e.target.value })}
                  placeholder="coordinator@psgcas.ac.in"
                  className="w-full border border-[#DFEAE2] rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#198754]"
                />
              </div>

              <div>
                <label className="block font-semibold text-[#1C3027] mb-1">Site Public URL</label>
                <input
                  type="url"
                  value={settings.site_url}
                  onChange={(e) => setSettings({ ...settings, site_url: e.target.value })}
                  placeholder="https://psgcas.ac.in/iic"
                  className="w-full border border-[#DFEAE2] rounded-lg p-2.5 text-xs focus:outline-none focus:ring-1 focus:ring-[#198754]"
                />
              </div>
            </div>

            {/* Reminders checkbox */}
            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="remindersEnabled"
                checked={settings.reminders_enabled}
                onChange={(e) => setSettings({ ...settings, reminders_enabled: e.target.checked })}
                className="rounded border-[#DFEAE2] text-[#198754] focus:ring-[#198754]"
              />
              <label htmlFor="remindersEnabled" className="font-semibold text-[#1C3027] cursor-pointer">
                Enable automated monthly reminder emails on the 20th of each month
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-xl font-bold text-xs text-white bg-[#145A42] hover:bg-[#145A42]/90 shadow-sm"
              >
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Email Settings</span>
              </button>
            </div>
          </form>
        </div>

        {/* Manual Triggers Card (1 Col) */}
        <div className="bg-white rounded-2xl p-6 border border-[#DFEAE2] shadow-xs space-y-6">
          <div className="flex items-center gap-2 pb-3 border-b border-[#DFEAE2]">
            <Send className="w-5 h-5 text-[#198754]" />
            <h3 className="text-base font-bold text-[#145A42]">Email Actions</h3>
          </div>

          {/* Test Email */}
          <div className="p-4 rounded-xl bg-[#F5F9F6] border border-slate-200/80 space-y-3">
            <h4 className="text-xs font-bold text-[#145A42]">Send Test Email</h4>
            <p className="text-[11px] text-[#64756B] leading-relaxed">
              Verify that the Google Apps Script webhook receives requests and delivers emails to{' '}
              <b>{settings.admin_email || 'coordinator'}</b>.
            </p>

            {testMessage && (
              <div className="text-[11px] text-emerald-700 bg-emerald-50 p-2 rounded border border-emerald-200">
                {testMessage.text}
              </div>
            )}

            <button
              type="button"
              onClick={handleSendTestEmail}
              disabled={sendingTest}
              className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold bg-white border border-[#DFEAE2] hover:bg-[#DDF3E8]/50 text-[#145A42] transition-colors shadow-sm"
            >
              {sendingTest && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>Send Test Email Now</span>
            </button>
          </div>

          {/* Broadcast Monthly Reminders */}
          <div className="p-4 rounded-xl bg-amber-50/60 border border-amber-200/80 space-y-3">
            <h4 className="text-xs font-bold text-amber-900">Broadcast Monthly Reminders</h4>
            <p className="text-[11px] text-amber-800 leading-relaxed">
              Sends an immediate reminder email to all departments that have not yet filed a report for the current month.
            </p>

            {reminderMessage && (
              <div className="text-[11px] text-emerald-800 bg-emerald-100/70 p-2 rounded">
                {reminderMessage.text}
              </div>
            )}

            <button
              type="button"
              onClick={handleSendReminders}
              disabled={sendingReminders}
              className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-bold transition-all shadow-sm ${
                isArmed
                  ? 'bg-rose-600 hover:bg-rose-700 text-white animate-pulse'
                  : 'bg-[#145A42] hover:bg-[#145A42]/90 text-white'
              }`}
            >
              {sendingReminders ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Dispatching Reminders…</span>
                </>
              ) : isArmed ? (
                <span>Click Again to Confirm Send</span>
              ) : (
                <>
                  <Bell className="w-3.5 h-3.5" />
                  <span>Send Month Reminders Now</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Real-time Email Audit Log */}
      <div className="bg-white rounded-2xl border border-[#DFEAE2] shadow-xs overflow-hidden">
        <div className="p-5 border-b border-[#DFEAE2] flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-[#145A42]">Email Dispatch Audit Log</h3>
            <p className="text-xs text-[#64756B] mt-0.5">
              Live trail of all system-generated emails sent through Google Apps Script.
            </p>
          </div>
          <button
            type="button"
            onClick={loadEmailLogs}
            disabled={loadingLogs}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#64756B] hover:text-[#145A42] hover:bg-[#DDF3E8]/50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead>
              <tr className="border-b border-[#DFEAE2] bg-[#F5F9F6] text-[#64756B] font-semibold whitespace-nowrap">
                <th className="py-3 px-3">Timestamp</th>
                <th className="py-3 px-3">Email Type</th>
                <th className="py-3 px-3">Recipient(s)</th>
                <th className="py-3 px-3" style={{ minWidth: 260 }}>
                  Subject / Summary
                </th>
                <th className="py-3 px-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-psg-border">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#64756B]">
                    No emails logged yet.
                  </td>
                </tr>
              ) : (
                logs.map((log, idx) => (
                  <tr key={log.id || idx} className="hover:bg-[#F5F9F6]/60 transition-colors">
                    <td className="py-3 px-3 whitespace-nowrap text-[#64756B]">
                      {formatDateTime(log.created_at)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-bold text-[#145A42]">
                      {KIND_LABELS[log.kind] || log.kind}
                    </td>
                    <td className="py-3 px-3 text-[#1C3027]">
                      {log.recipients && log.recipients.length > 0
                        ? log.recipients.join(', ')
                        : 'Coordinator'}
                    </td>
                    <td className="py-3 px-3 font-medium text-[#1C3027]">{log.summary}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {log.status_code && log.status_code >= 200 && log.status_code < 400 ? (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800">
                          Sent to Google
                        </span>
                      ) : log.error_msg ? (
                        <span
                          className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-rose-100 text-rose-800"
                          title={log.error_msg}
                        >
                          Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-100 text-amber-800">
                          Dispatched
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
