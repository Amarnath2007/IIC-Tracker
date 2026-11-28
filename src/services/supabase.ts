import { createClient } from '@supabase/supabase-js';
import type { Department, Report, QueryItem, ComplianceItem, EmailSettings, EmailLogItem } from '@/types';

// Environment variable configuration with safe production fallbacks
const SUPABASE_URL =
  (import.meta.env.VITE_SUPABASE_URL || '').trim() || 'https://cjepzeuayihmrjgbhizo.supabase.co';
const SUPABASE_ANON_KEY =
  (import.meta.env.VITE_SUPABASE_ANON_KEY || '').trim() ||
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNqZXB6ZXVheWlobXJqZ2JoaXpvIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM0MjEwMDMsImV4cCI6MjEwODk5NzAwM30.1DuinHB_KDvbTgkH8T9ysLNwB7WvVwBFUGxDTNDuRaA';

export const STORAGE_BUCKET = (import.meta.env.VITE_STORAGE_BUCKET || '').trim() || 'iic-reports';
export const IS_TEST_MODE = String(import.meta.env.VITE_TEST_MODE || '').trim().toLowerCase() === 'true';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// Pre-configured mock data for offline testing
export const MOCK_DEPTS: Department[] = [
  { id: 'd1', type: 'Aided', name: 'B.COM', faculty: 'Dr. S. Sangeetha', mobile: '9843871360', email: 'sangeetha@psgcas.ac.in' },
  { id: 'd2', type: 'Aided', name: 'Computer Science', faculty: 'Dr. R. Kannan', mobile: '9443210987', email: 'kannan@psgcas.ac.in' },
  { id: 'd3', type: 'Aided', name: 'Mathematics', faculty: 'Dr. M. Geetha', mobile: '9876543211', email: 'geetha@psgcas.ac.in' },
  { id: 'd4', type: 'Aided', name: 'Physics', faculty: 'Dr. K. Balakrishnan', mobile: '9842109876', email: 'balakrishnan@psgcas.ac.in' },
  { id: 'd5', type: 'Aided', name: 'Chemistry', faculty: 'Dr. P. Ramesh', mobile: '9442098765', email: 'ramesh@psgcas.ac.in' },
  { id: 'd6', type: 'Aided', name: 'Economics', faculty: 'Dr. V. Priya', mobile: '9894123456', email: 'priya@psgcas.ac.in' },
  { id: 'd7', type: 'Aided', name: 'English', faculty: 'Dr. J. Suresh', mobile: '9789012345', email: 'suresh@psgcas.ac.in' },
  { id: 'd8', type: 'SF', name: 'Commerce (CA)', faculty: 'Dr. A. Murugan', mobile: '9865123456', email: 'murugan@psgcas.ac.in' },
  { id: 'd9', type: 'SF', name: 'Computer Applications (BCA)', faculty: 'Dr. T. Kavitha', mobile: '9443123456', email: 'kavitha@psgcas.ac.in' },
  { id: 'd10', type: 'SF', name: 'Biotechnology', faculty: 'Dr. D. Anand', mobile: '9894765432', email: 'anand@psgcas.ac.in' },
  { id: 'd11', type: 'SF', name: 'Business Administration (BBA)', faculty: 'Dr. N. Rajesh', mobile: '9842567890', email: 'rajesh@psgcas.ac.in' },
  { id: 'd12', type: 'SF', name: 'Information Technology', faculty: 'Dr. G. Lakshmi', mobile: '9789654321', email: 'lakshmi@psgcas.ac.in' }
];

export const MOCK_REPORTS: Report[] = [
  {
    id: 'r1',
    type: 'Aided',
    dept: 'Computer Science',
    faculty: 'Dr. R. Kannan',
    mobile: '9443210987',
    email: 'kannan@psgcas.ac.in',
    quarter: 'Quarter 1',
    month: '2026-09',
    title: 'Workshop on Problem Solving and Ideation Techniques',
    iic_activity: 'Workshop on Problem Solving and Ideation',
    file_path: 'mock/r1.docx',
    file_name: 'CS_Ideation_Workshop_Report.docx',
    file_size: 1450000,
    submission: 'Submitted',
    verification: 'Verified',
    remarks: 'Thanks for Submission. Well organized with strong student attendance.',
    created_at: '2026-09-28T10:30:00Z',
    seen_at: '2026-09-28T11:00:00Z',
    ai_score: 94,
    ai_decision: 'Verified',
    ai_checked_at: '2026-09-28T10:35:00Z',
    ai_review: {
      beneficiaries: { total: 125, students: 115, faculty: 10, external: 0 },
      words: 780,
      images: 4,
      relevance: { score: 98, subject: 'Ideation' },
      summary: 'Comprehensive ideation workshop with high student participation and clear outcomes.'
    }
  },
  {
    id: 'r2',
    type: 'Aided',
    dept: 'Chemistry',
    faculty: 'Dr. P. Ramesh',
    mobile: '9442098765',
    email: 'ramesh@psgcas.ac.in',
    quarter: 'Quarter 1',
    month: '2026-10',
    title: 'Seminar on IPR Basics for Innovators and Entrepreneurs',
    iic_activity: 'IPR Basics for Innovators & Entrepreneurs',
    file_path: 'mock/r2.docx',
    file_name: 'Chemistry_IPR_Seminar.docx',
    file_size: 2100000,
    submission: 'Submitted',
    verification: 'Verified',
    remarks: 'Thanks for Submission.',
    created_at: '2026-10-14T14:15:00Z',
    seen_at: '2026-10-14T15:00:00Z',
    ai_score: 88,
    ai_decision: 'Verified',
    ai_checked_at: '2026-10-14T14:20:00Z',
    ai_review: {
      beneficiaries: { total: 85, students: 75, faculty: 8, external: 2 },
      words: 620,
      images: 3,
      relevance: { score: 92, subject: 'IPR' },
      summary: 'Well documented IPR session with patent attorney guest speaker.'
    }
  },
  {
    id: 'r3',
    type: 'SF',
    dept: 'Biotechnology',
    faculty: 'Dr. D. Anand',
    mobile: '9894765432',
    email: 'anand@psgcas.ac.in',
    quarter: 'Quarter 1',
    month: '2026-11',
    title: 'Field Visit on Identifying Problems and Achieving Problem-Solution Fit',
    iic_activity: 'Field Visit on Identifying Problems and Session on Achieving Problem–Solution Fit',
    file_path: 'mock/r3.docx',
    file_name: 'Biotech_Incubation_Visit.docx',
    file_size: 3200000,
    submission: 'Submitted',
    verification: 'Verified',
    remarks: 'Good industrial exposure for students at PSG STEP.',
    created_at: '2026-11-08T16:00:00Z',
    seen_at: '2026-11-08T16:30:00Z',
    ai_score: 91,
    ai_decision: 'Verified',
    ai_checked_at: '2026-11-08T16:05:00Z',
    ai_review: {
      beneficiaries: { total: 48, students: 45, faculty: 3, external: 0 },
      words: 540,
      images: 5,
      relevance: { score: 95, subject: 'Field Visit' },
      summary: 'Field visit to PSG STEP pre-incubation facility.'
    }
  },
  {
    id: 'r4',
    type: 'Aided',
    dept: 'Physics',
    faculty: 'Dr. K. Balakrishnan',
    mobile: '9842109876',
    email: 'balakrishnan@psgcas.ac.in',
    quarter: 'Quarter 2',
    month: '2026-12',
    title: 'Outreach Program on Innovation & Entrepreneurship in Schools',
    iic_activity: 'Innovation & Entrepreneurship Outreach Program in Schools',
    file_path: 'mock/r4.docx',
    file_name: 'Physics_School_Outreach.docx',
    file_size: 1800000,
    submission: 'Submitted',
    verification: 'Returned for Correction',
    remarks: 'Please attach geotagged photos with date stamp and student attendance list.',
    edit_token: 'mock-token-r4',
    resubmit_count: 0,
    created_at: '2026-12-18T11:20:00Z',
    seen_at: '2026-12-18T12:00:00Z',
    ai_score: 55,
    ai_decision: 'Returned',
    ai_checked_at: '2026-12-18T11:25:00Z',
    ai_review: {
      beneficiaries: { total: 110, students: 105, faculty: 5, external: 0 },
      words: 380,
      images: 1,
      checks: [
        { id: 'Photos', note: 'Only 1 photo found; minimum 3 geotagged photos required.', pass: false, critical: true }
      ]
    }
  },
  {
    id: 'r5',
    type: 'SF',
    dept: 'Business Administration (BBA)',
    faculty: 'Dr. N. Rajesh',
    mobile: '9842567890',
    email: 'rajesh@psgcas.ac.in',
    quarter: 'Quarter 2',
    month: '2027-01',
    title: 'Workshop: Marketing Strategies for Innovators, Entrepreneurs & Start-ups',
    iic_activity: 'Workshop: Marketing Research and Marketing Strategies for Innovators, Entrepreneurs & Start-ups',
    file_path: 'mock/r5.docx',
    file_name: 'BBA_Marketing_Strategies.docx',
    file_size: 2450000,
    submission: 'Submitted',
    verification: 'Verified',
    remarks: 'Thanks for Submission. Detailed case study discussion included.',
    created_at: '2027-01-22T09:40:00Z',
    seen_at: '2027-01-22T10:15:00Z',
    ai_score: 96,
    ai_decision: 'Verified',
    ai_checked_at: '2027-01-22T09:45:00Z',
    ai_review: {
      beneficiaries: { total: 95, students: 90, faculty: 5, external: 0 },
      words: 810,
      images: 4,
      relevance: { score: 99, subject: 'Marketing Strategies' }
    }
  },
  {
    id: 'r6',
    type: 'Aided',
    dept: 'Mathematics',
    faculty: 'Dr. M. Geetha',
    mobile: '9876543211',
    email: 'geetha@psgcas.ac.in',
    quarter: 'Quarter 2',
    month: '2027-02',
    title: 'National Science Day Celebration: Mathematical Modeling in Innovation',
    iic_activity: 'National Science Day',
    file_path: 'mock/r6.docx',
    file_name: 'Maths_Science_Day_Report.docx',
    file_size: 1950000,
    submission: 'Submitted',
    verification: 'Verified',
    remarks: 'Thanks for Submission.',
    created_at: '2027-02-28T15:30:00Z',
    seen_at: '2027-02-28T16:00:00Z',
    ai_score: 92,
    ai_decision: 'Verified',
    ai_checked_at: '2027-02-28T15:35:00Z',
    ai_review: {
      beneficiaries: { total: 140, students: 130, faculty: 10, external: 0 },
      words: 710,
      images: 6
    }
  },
  {
    id: 'r7',
    type: 'SF',
    dept: 'Computer Applications (BCA)',
    faculty: 'Dr. T. Kavitha',
    mobile: '9443123456',
    email: 'kavitha@psgcas.ac.in',
    quarter: 'Quarter 3',
    month: '2027-03',
    title: 'Session on Business Model Canvas (BMC) & Business Model Fit',
    iic_activity: 'Session/Workshop on Business Model Canvas (BMC) & Business Model Fit',
    file_path: 'mock/r7.docx',
    file_name: 'BCA_BMC_Workshop.docx',
    file_size: 2800000,
    submission: 'Submitted',
    verification: 'Pending Verification',
    remarks: '',
    created_at: '2027-03-12T11:00:00Z',
    seen_at: null,
    ai_score: 87,
    ai_decision: 'Verified',
    ai_checked_at: '2027-03-12T11:05:00Z',
    ai_review: {
      beneficiaries: { total: 80, students: 76, faculty: 4, external: 0 },
      words: 590,
      images: 4
    }
  },
  {
    id: 'r8',
    type: 'Aided',
    dept: 'B.COM',
    faculty: 'Dr. S. Sangeetha',
    mobile: '9843871360',
    email: 'sangeetha@psgcas.ac.in',
    quarter: 'Quarter 3',
    month: '2027-04',
    title: 'Workshop on Raising Capital and Finance Management for Start-ups',
    iic_activity: 'Workshop on Raising Capital and Finance Management for Start-ups',
    file_path: 'mock/r8.docx',
    file_name: 'BCom_Startup_Capital_Workshop.docx',
    file_size: 3100000,
    submission: 'Submitted',
    verification: 'Pending Verification',
    remarks: '',
    created_at: '2027-04-18T14:10:00Z',
    seen_at: null,
    ai_score: 93,
    ai_decision: 'Verified',
    ai_checked_at: '2027-04-18T14:15:00Z',
    ai_review: {
      beneficiaries: { total: 160, students: 152, faculty: 8, external: 0 },
      words: 920,
      images: 5
    }
  },
  {
    id: 'r9',
    type: 'Aided',
    dept: 'Economics',
    faculty: 'Dr. V. Priya',
    mobile: '9894123456',
    email: 'priya@psgcas.ac.in',
    quarter: 'Quarter 3',
    month: '2027-05',
    title: 'National Technology Day: Technology Adoption and Start-up Economy',
    iic_activity: 'National Technology Day',
    file_path: 'mock/r9.docx',
    file_name: 'Economics_Tech_Day.docx',
    file_size: 1650000,
    submission: 'Submitted',
    verification: 'Verified',
    remarks: 'Good interdisciplinary session.',
    created_at: '2027-05-11T16:20:00Z',
    seen_at: '2027-05-11T17:00:00Z',
    ai_score: 90,
    ai_decision: 'Verified',
    ai_checked_at: '2027-05-11T16:25:00Z',
    ai_review: {
      beneficiaries: { total: 64, students: 60, faculty: 4, external: 0 },
      words: 630,
      images: 4
    }
  },
  {
    id: 'r10',
    type: 'SF',
    dept: 'Commerce (CA)',
    faculty: 'Dr. A. Murugan',
    mobile: '9865123456',
    email: 'murugan@psgcas.ac.in',
    quarter: 'Quarter 4',
    month: '2027-06',
    title: 'Workshop on Angel Investment and VC Funding Opportunities',
    iic_activity: 'Workshop on Angel Investment / VC Funding Opportunities, Fundraising & Investor Pitch Preparation',
    file_path: 'mock/r10.docx',
    file_name: 'CommerceCA_Angel_Investment.docx',
    file_size: 2250000,
    submission: 'Submitted',
    verification: 'Verified',
    remarks: 'Excellent resource person session with active student Q&A.',
    created_at: '2027-06-15T11:45:00Z',
    seen_at: '2027-06-15T12:00:00Z',
    ai_score: 95,
    ai_decision: 'Verified',
    ai_checked_at: '2027-06-15T11:50:00Z',
    ai_review: {
      beneficiaries: { total: 115, students: 105, faculty: 7, external: 3 },
      words: 850,
      images: 5
    }
  }
];

export const MOCK_QUERIES: QueryItem[] = [
  {
    id: 'q1',
    type: 'Aided',
    dept: 'Physics',
    faculty: 'Dr. K. Balakrishnan',
    mobile: '9842109876',
    email: 'balakrishnan@psgcas.ac.in',
    quarter: 'Quarter 2',
    month: '2026-12',
    title: 'Physics Outreach Event',
    query: 'The event was conducted on Dec 20, but attendance list scanning was delayed due to winter vacation. Can we submit after reopening?',
    status: 'Resolved',
    reply: 'Yes, you can upload the report with permission letter. The deadline has been extended.',
    created_at: '2026-12-22T09:00:00Z'
  },
  {
    id: 'q2',
    type: 'SF',
    dept: 'Biotechnology',
    faculty: 'Dr. D. Anand',
    mobile: '9894765432',
    email: 'anand@psgcas.ac.in',
    quarter: 'Quarter 3',
    month: '2027-03',
    title: 'Patent Facilitation Visit',
    query: 'Our word report has 12 high-resolution photos and is 6.5 MB. The system says limit is 5 MB.',
    status: 'In Progress',
    reply: 'Please use File -> Compress Pictures in Word and choose Email/Web (96/150 ppi), then upload.',
    created_at: '2027-03-25T14:30:00Z'
  },
  {
    id: 'q3',
    type: 'Aided',
    dept: 'Economics',
    faculty: 'Dr. V. Priya',
    mobile: '9894123456',
    email: 'priya@psgcas.ac.in',
    quarter: 'Quarter 4',
    month: '2027-06',
    title: '',
    query: 'The guest speaker from Bangalore rescheduled the session to next month. We will conduct it in July under Quarter 4.',
    status: 'Open',
    reply: '',
    created_at: '2027-06-10T10:15:00Z'
  }
];

export const MOCK_COMPLIANCE: Record<string, ComplianceItem> = {
  'FSI.SU': { id: 'FSI.SU', count: 8, target: '2027-04', notes: 'DPIIT recognised startups' },
  'IA.ITRL': { id: 'IA.ITRL', count: 12, target: '2027-05', notes: 'TRL stage 4 prototypes' },
  'RIO.PU': { id: 'RIO.PU', count: 24, target: '2027-06', notes: 'SCI publications with IIC theme' },
  'PII.PI': { id: 'PII.PI', count: 6, target: '2027-03', notes: 'Pre-incubation units active' }
};
