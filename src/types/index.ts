export type DepartmentType = 'Aided' | 'SF';

export interface Department {
  id: string;
  type: DepartmentType;
  name: string;
  faculty: string;
  mobile: string;
  email: string;
  created_at?: string;
}

export type VerificationStatus =
  | 'Pending Verification'
  | 'Verified'
  | 'Returned for Correction'
  | 'Rejected';

export interface AIReviewCheck {
  id: string;
  note: string;
  pass: boolean;
  critical?: boolean;
}

export interface AIReview {
  beneficiaries?: {
    total?: number;
    students?: number;
    faculty?: number;
    external?: number;
  };
  words?: number;
  images?: number;
  doc_text?: string;
  relevance?: {
    score?: number;
    subject?: string;
    off_topic?: string[];
  };
  summary?: string;
  checks?: AIReviewCheck[];
  classify?: string;
}

export interface Report {
  id: string;
  type: DepartmentType;
  dept: string;
  faculty: string;
  mobile: string;
  email: string;
  quarter: string;
  month: string;
  title: string;
  iic_activity: string;
  file_path: string;
  file_name: string;
  file_size: number;
  file_url?: string;
  formatted?: boolean;
  submission?: string;
  verification: VerificationStatus;
  remarks?: string;
  query?: string;
  seen_at?: string | null;
  edit_token?: string;
  resubmit_count?: number;
  resubmitted_at?: string;
  ai_review?: AIReview;
  ai_attempts?: number;
  ai_score?: number;
  ai_decision?: string;
  ai_checked_at?: string;
  ai_error?: string;
  drive_id?: string;
  drive_url?: string;
  created_at: string;
}

export type QueryStatus = 'Open' | 'In Progress' | 'Resolved';

export interface QueryItem {
  id: string;
  report_id?: string | null;
  type: DepartmentType;
  dept: string;
  faculty: string;
  mobile?: string;
  email?: string;
  quarter?: string;
  month?: string;
  title?: string;
  query: string;
  status: QueryStatus;
  reply?: string;
  created_at: string;
}

export interface ComplianceItem {
  id: string;
  code?: string;
  year?: number;
  count?: number;
  status?: string;
  target?: string;
  remarks?: string;
  notes?: string;
  updated_at?: string;
}

export interface EmailSettings {
  secret?: string;
  webhook_url?: string;
  admin_email?: string;
  site_url?: string;
  reminders_enabled?: boolean;
}

export interface EmailLogItem {
  id?: string;
  kind: 'submitted' | 'status' | 'reminder' | 'reminder_summary' | 'test' | string;
  recipients?: string[];
  recipient?: string;
  subject?: string;
  status?: string;
  summary?: string;
  status_code?: number | null;
  error_msg?: string | null;
  created_at: string;
}

export interface MonthWindow {
  opens: Date;
  closes: Date;
  state: 'open' | 'closed' | 'future';
  closesLabel: string;
}

export interface LateInfo {
  late: boolean;
  days: number;
  deadline: string;
}
