import type { MonthWindow, LateInfo, Report } from '@/types';

export const QUARTERS = ['Quarter 1', 'Quarter 2', 'Quarter 3', 'Quarter 4'] as const;

export const VERIFICATION_STATUSES = [
  'Pending Verification',
  'Verified',
  'Returned for Correction',
  'Rejected',
] as const;

export const FULL_MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
];

export const SHORT_MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'
];

export const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
export const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
export const GRACE_DAYS = 10;

export function formatFileSize(bytes: number): string {
  if (bytes >= 1048576) {
    return (bytes / 1048576).toFixed(1) + ' MB';
  }
  return Math.max(1, Math.round(bytes / 1024)) + ' KB';
}

export function formatDate(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return String(dateStr);
  }
}

export function formatDateTime(dateStr?: string | Date | null): string {
  if (!dateStr) return '—';
  try {
    return new Date(dateStr).toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return String(dateStr);
  }
}

export function formatShortQuarter(q?: string): string {
  return String(q || '').replace('Quarter ', 'Q');
}

export function formatMonthLabel(key?: string): string {
  if (!key) return '';
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) return key;
  const monthIdx = parseInt(match[2], 10) - 1;
  return `${FULL_MONTHS[monthIdx]} ${match[1]}`;
}

export function formatShortMonthLabel(key?: string): string {
  if (!key) return '';
  const match = /^(\d{4})-(\d{2})$/.exec(key);
  if (!match) return key;
  const monthIdx = parseInt(match[2], 10) - 1;
  return `${SHORT_MONTHS[monthIdx]} ${match[1]}`;
}

export function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getQuarterForMonthKey(monthKey: string): string {
  const m = parseInt(monthKey.slice(5, 7), 10);
  if (isNaN(m)) return '';
  // IIC year Sep–Aug: Sep(9)-Nov(11) Q1, Dec(12)-Feb(2) Q2, Mar(3)-May(5) Q3, Jun(6)-Aug(8) Q4
  const qNum = Math.floor(((m - 9 + 12) % 12) / 3) + 1;
  return `Quarter ${qNum}`;
}

export function getMonthsForQuarter(quarter: string): Array<{ label: string; keys: string[] }> {
  const qNum = parseInt(quarter.slice(-1), 10);
  if (!qNum || isNaN(qNum)) return [];

  const now = new Date();
  const curIicYear = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const groups: Array<{ label: string; keys: string[] }> = [];

  for (const y of [curIicYear, curIicYear - 1]) {
    const keys: string[] = [];
    for (let i = 0; i < 3; i++) {
      const monthDate = new Date(y, 8 + (qNum - 1) * 3 + i, 1);
      keys.push(getMonthKey(monthDate));
    }
    groups.push({
      label: `IIC year ${y}–${String((y + 1) % 100).padStart(2, '0')}`,
      keys,
    });
  }

  return groups;
}

export function getMonthWindow(monthKey: string): MonthWindow | null {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey || '');
  if (!match) return null;

  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const opens = new Date(y, m - 1, 1);
  const closes = new Date(y, m, GRACE_DAYS);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const state: 'open' | 'closed' | 'future' =
    today < opens ? 'future' : today > closes ? 'closed' : 'open';

  const closesLabel = `${closes.getDate()} ${FULL_MONTHS[closes.getMonth()]} ${closes.getFullYear()}`;

  return { opens, closes, state, closesLabel };
}

export function getLateInfo(report: Partial<Report>): LateInfo {
  if (!report || !report.month) {
    return { late: false, days: 0, deadline: '' };
  }
  const win = getMonthWindow(report.month);
  const at = report.created_at ? new Date(report.created_at) : null;
  if (!win || !at) {
    return { late: false, days: 0, deadline: win ? win.closesLabel : '' };
  }
  const end = new Date(win.closes);
  end.setHours(23, 59, 59, 999);
  const isLate = at > end;
  const days = isLate ? Math.max(Math.ceil((at.getTime() - end.getTime()) / 864e5), 0) : 0;
  return { late: isLate, days, deadline: win.closesLabel };
}

export function getWindowMessage(monthKey: string, isCoordinator = false): string {
  const win = getMonthWindow(monthKey);
  if (!win || win.state === 'open') return '';

  if (win.state === 'future') {
    return `Reports for ${formatMonthLabel(monthKey)} can be submitted from 1 ${formatMonthLabel(monthKey)}.`;
  }

  if (isCoordinator) {
    return '';
  }

  return `The last date for ${formatMonthLabel(monthKey)} reports was ${win.closesLabel}. Late reports are uploaded only by the CII&E coordinator: email your report to iic@psgcas.ac.in, or explain the delay in field 11 (without a file).`;
}

export async function validateDocxFile(file: File): Promise<string> {
  if (/\.doc$/i.test(file.name)) {
    return 'This is an old .doc file. Open it in Word, choose Save As → Word Document (.docx), and upload that.';
  }
  if (!/\.docx$/i.test(file.name)) {
    return `Only Word files (.docx) can be uploaded. "${file.name}" is not a Word document.`;
  }
  if (!file.size) {
    return 'This file is empty.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return `This file is ${formatFileSize(file.size)}. The limit is 5 MB — compress pictures in Word (File → Compress Pictures) and try again.`;
  }

  try {
    const buffer = await file.slice(0, 4).arrayBuffer();
    const bytes = new Uint8Array(buffer);
    // Standard ZIP signature: 'PK' (0x50, 0x4B)
    if (bytes[0] !== 0x50 || bytes[1] !== 0x4B) {
      return 'This file has a .docx name but is not a valid Word document.';
    }
  } catch {
    return 'Could not read the file. Please try again.';
  }

  return '';
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_+/g, '_').slice(-120) || 'report.docx';
}

export function getFriendlyErrorMessage(error: any): string {
  const msg = String(error?.message || error?.error_description || error || '');
  if (/Failed to fetch|NetworkError/i.test(msg)) {
    return 'Could not reach the server. Please check your internet connection and try again.';
  }
  if (/mime type|invalid_mime/i.test(msg)) {
    return 'Only Word (.docx) files are accepted.';
  }
  if (/exceeded the maximum|too large|Payload too large/i.test(msg)) {
    return 'The file exceeds the maximum 5 MB limit.';
  }
  if (/duplicate key/i.test(msg)) {
    return 'That entry already exists.';
  }
  if (/Email not confirmed/i.test(msg)) {
    return 'Email is not confirmed yet in Supabase Auth. Run the SQL query in Supabase SQL Editor to confirm ecell@psgcas.ac.in instantly.';
  }
  if (/Invalid login credentials/i.test(msg)) {
    return 'Invalid login credentials. Make sure ecell@psgcas.ac.in has been created and confirmed in Supabase.';
  }
  if (/relation .*queries|does not exist/i.test(msg)) {
    return 'The queries table is not installed in the database yet.';
  }
  return msg || 'An unexpected error occurred. Please try again.';
}
