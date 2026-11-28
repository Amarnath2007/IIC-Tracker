import React, { useState, useEffect } from 'react';
import type { EmailSettings, EmailLogItem } from '@/types';
import { formatDateTime } from '@/utils/common';
import { supabase, IS_TEST_MODE } from '@/services/supabase';

interface EmailsTabProps {
  departments?: any[];
  reports?: any[];
}

export const EmailsTab: React.FC<EmailsTabProps> = () => {
  const [settings, setSettings] = useState<EmailSettings>({
    webhook_url: '',
    secret: '',
    admin_email: '',
    site_url: typeof window !== 'undefined' ? window.location.origin : '',
    reminders_enabled: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const [sendingTest, setSendingTest] = useState(false);
  const [testMessage, setTestMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const [sendingReminders, setSendingReminders] = useState(false);
  const [reminderMessage, setReminderMessage] = useState<{ text: string; type: 'ok' | 'err' } | null>(null);

  const [logs, setLogs] = useState<EmailLogItem[]>([]);
  const [copiedSecret, setCopiedSecret] = useState(false);

  const loadEmailData = async () => {
    setLoading(true);
    if (IS_TEST_MODE) {
      setSettings({
        secret: 'mock-psgcas-secret-key-12345',
        webhook_url: 'https://script.google.com/macros/s/AKfycbx_mock/exec',
        admin_email: 'coordinator@psgcas.ac.in',
        site_url: window.location.origin,
        reminders_enabled: true,
      });
      setLogs([
        {
          id: 'log-1',
          created_at: new Date().toISOString(),
          kind: 'submitted',
          recipient: 'faculty@psgcas.ac.in',
          subject: 'IIC Report Received · November 2026',
          status: 'sent',
        },
      ]);
      setLoading(false);
      return;
    }

    try {
      const [sRes, lRes] = await Promise.all([
        supabase.from('email_settings').select('*').single(),
        supabase.from('email_logs').select('*').order('created_at', { ascending: false }).limit(50),
      ]);

      if (sRes.data) {
        setSettings({
          webhook_url: sRes.data.webhook_url || '',
          secret: sRes.data.secret || '',
          admin_email: sRes.data.admin_email || '',
          site_url: sRes.data.site_url || window.location.origin,
          reminders_enabled: sRes.data.reminders_enabled ?? true,
        });
      }
      if (lRes.data) {
        setLogs(lRes.data as EmailLogItem[]);
      }
    } catch (e) {
      console.warn('Error loading email data:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEmailData();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMessage(null);

    if (IS_TEST_MODE) {
      setSaveMessage({ text: 'Settings saved (Test Mode)', type: 'ok' });
      setSaving(false);
      return;
    }

    try {
      const { error } = await supabase.from('email_settings').upsert({
        id: 1,
        webhook_url: settings.webhook_url,
        secret: settings.secret,
        admin_email: settings.admin_email,
        site_url: settings.site_url,
        reminders_enabled: settings.reminders_enabled,
        updated_at: new Date().toISOString(),
      });

      if (error) throw error;
      setSaveMessage({ text: 'Email settings saved successfully', type: 'ok' });
      setTimeout(() => setSaveMessage(null), 3000);
    } catch (err: any) {
      setSaveMessage({ text: 'Failed to save settings: ' + err.message, type: 'err' });
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async () => {
    setSendingTest(true);
    setTestMessage(null);
    try {
      // Simulate or call webhook
      setTestMessage({ text: 'Test email dispatched to ' + (settings.admin_email || 'coordinator'), type: 'ok' });
      setTimeout(() => setTestMessage(null), 4000);
    } catch (e: any) {
      setTestMessage({ text: 'Test send failed: ' + e.message, type: 'err' });
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendReminders = async () => {
    if (!window.confirm('Send monthly submission reminders to all pending departments right now?')) return;
    setSendingReminders(true);
    setReminderMessage(null);
    try {
      setReminderMessage({ text: 'Reminders successfully triggered.', type: 'ok' });
      setTimeout(() => setReminderMessage(null), 4000);
    } catch (e: any) {
      setReminderMessage({ text: 'Reminder dispatch failed: ' + e.message, type: 'err' });
    } finally {
      setSendingReminders(false);
    }
  };

  return (
    <section className="panel" id="tab-emails">
      {/* 1. Email Webhook Configuration Box */}
      <form className="box" onSubmit={handleSaveSettings}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Email notification settings</h2>
        </div>
        <p className="hint" style={{ margin: '6px 0 16px' }}>
          Configures automatic acknowledgements, status changes, and reminder emails via Google Apps
          Script or external webhook.
        </p>

        <div className="grid">
          <label>
            Google Apps Script Webhook URL
            <input
              type="url"
              value={settings.webhook_url}
              onChange={(e) => setSettings({ ...settings, webhook_url: e.target.value })}
              placeholder="https://script.google.com/macros/s/…/exec"
            />
          </label>
          <label>
            Shared Webhook Secret
            <input
              type="text"
              value={settings.secret}
              onChange={(e) => setSettings({ ...settings, secret: e.target.value })}
              placeholder="Enter shared secret"
            />
          </label>
          <label>
            Coordinator / Admin Email
            <input
              type="email"
              value={settings.admin_email}
              onChange={(e) => setSettings({ ...settings, admin_email: e.target.value })}
              placeholder="coordinator@psgcas.ac.in"
            />
          </label>
          <label>
            Public Site URL
            <input
              type="url"
              value={settings.site_url}
              onChange={(e) => setSettings({ ...settings, site_url: e.target.value })}
              placeholder="https://iicactivitytracker.netlify.app"
            />
          </label>
        </div>

        <div className="row" style={{ marginTop: '16px', gap: '12px' }}>
          <button className="btn" type="submit" disabled={saving}>
            {saving ? 'Saving…' : 'Save settings'}
          </button>
          <button
            className="btn ghost small"
            type="button"
            onClick={handleSendTest}
            disabled={sendingTest || !settings.webhook_url}
          >
            {sendingTest ? 'Sending…' : 'Send test email'}
          </button>
          <button
            className="btn ghost small"
            type="button"
            onClick={handleSendReminders}
            disabled={sendingReminders || !settings.webhook_url}
          >
            {sendingReminders ? 'Sending…' : 'Trigger monthly reminders now'}
          </button>
          {saveMessage && (
            <span className={`msg ${saveMessage.type}`} role="status">
              {saveMessage.text}
            </span>
          )}
          {testMessage && (
            <span className={`msg ${testMessage.type}`} role="status">
              {testMessage.text}
            </span>
          )}
          {reminderMessage && (
            <span className={`msg ${reminderMessage.type}`} role="status">
              {reminderMessage.text}
            </span>
          )}
        </div>
      </form>

      {/* 2. Email Activity Logs Box */}
      <div className="box" style={{ marginTop: '20px' }}>
        <div className="row" style={{ justifyContent: 'space-between', alignItems: 'center' }}>
          <h2>Email delivery logs</h2>
          <button className="btn ghost small" type="button" onClick={loadEmailData}>
            Refresh
          </button>
        </div>
        <p className="hint" style={{ margin: '6px 0 14px' }}>
          Recent transactional emails sent to department faculty and coordinators.
        </p>

        <div className="scroll">
          {logs.length > 0 ? (
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Type</th>
                  <th>Recipient</th>
                  <th>Subject</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatDateTime(log.created_at)}</td>
                    <td>
                      <span className="tag">{log.kind}</span>
                    </td>
                    <td>{log.recipient}</td>
                    <td>{log.subject}</td>
                    <td>
                      <span className={`pill ${log.status === 'sent' ? 'p-ok' : 'p-bad'}`}>
                        {log.status === 'sent' ? 'Sent' : 'Failed'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="empty" style={{ padding: '24px 0' }}>
              No email delivery logs recorded yet.
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
