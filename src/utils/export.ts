import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable, { UserOptions } from 'jspdf-autotable';
import type { Report, Department } from '@/types';
import { formatDate, formatShortQuarter, formatMonthLabel } from './common';
import { getFrameworkLabel, getPolicyClassification } from './framework';

export function exportReportsToExcel(reports: Report[], filterDesc = ''): void {
  const headers = [
    'S.No', 'Aided/SF', 'Department', 'Faculty', 'Mobile', 'Email',
    'Quarter', 'Month', 'Activity Type', 'Classification', 'Report Title',
    'Beneficiaries', 'Submitted On', 'Verification', 'Remarks', 'Query', 'Drive Link'
  ];

  const dataRows = reports.map((r, i) => [
    i + 1,
    r.type,
    r.dept,
    r.faculty,
    r.mobile,
    r.email || '',
    formatShortQuarter(r.quarter),
    formatMonthLabel(r.month),
    getFrameworkLabel(r.iic_activity),
    getPolicyClassification(r),
    r.title,
    r.ai_review?.beneficiaries?.total ?? '—',
    formatDate(r.created_at),
    r.verification,
    r.remarks || '',
    r.query || '',
    r.drive_url || ''
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet([
    ['PSG College of Arts & Science - Centre for Innovation, Incubation & Entrepreneurship (CII&E)'],
    ['IIC Quarterly Reports Export', filterDesc ? `(${filterDesc})` : ''],
    [],
    headers,
    ...dataRows
  ]);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'IIC Reports');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `IIC_Reports_${stamp}.xlsx`);
}

export function exportSummaryToExcel(
  summaryRows: Array<[number, string, string, number, number, number, number, number]>,
  totalRow: [string, string, string, number, number, number, number, number]
): void {
  const headers = ['S.No', 'Aided/SF', 'Department', 'Q1', 'Q2', 'Q3', 'Q4', 'Total'];

  const worksheet = XLSX.utils.aoa_to_sheet([
    ['PSG College of Arts & Science - CII&E'],
    ['Department-wise Submitted Reports Summary'],
    [],
    headers,
    ...summaryRows,
    totalRow
  ]);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Summary');

  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `IIC_Department_Summary_${stamp}.xlsx`);
}

export function exportReportsToPdf(reports: Report[], filterDesc = ''): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });

  doc.setFontSize(14);
  doc.setTextColor(23, 59, 101); // PSGCAS Navy
  doc.text('PSG College of Arts & Science — CII&E', 40, 36);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(`IIC Reports · ${filterDesc || 'All'} · Total: ${reports.length} report(s)`, 40, 52);

  const head = [
    ['S.No', 'Stream', 'Department', 'Faculty', 'Quarter', 'Month', 'Report Title', 'Beneficiaries', 'Submitted', 'Status']
  ];

  const body = reports.map((r, i) => [
    i + 1,
    r.type,
    r.dept,
    `${r.faculty}\n${r.mobile}`,
    formatShortQuarter(r.quarter),
    formatMonthLabel(r.month),
    r.title,
    r.ai_review?.beneficiaries?.total ? String(r.ai_review.beneficiaries.total) : '—',
    formatDate(r.created_at),
    r.verification
  ]);

  const options: UserOptions = {
    startY: 65,
    head,
    body,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 4, overflow: 'linebreak' },
    headStyles: { fillColor: [23, 59, 101], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 30, halign: 'center' },
      1: { cellWidth: 45 },
      2: { cellWidth: 100 },
      3: { cellWidth: 110 },
      4: { cellWidth: 45, halign: 'center' },
      5: { cellWidth: 65 },
      6: { cellWidth: 160 },
      7: { cellWidth: 60, halign: 'center' },
      8: { cellWidth: 65 },
      9: { cellWidth: 80 }
    }
  };

  autoTable(doc, options);

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`IIC_Reports_${stamp}.pdf`);
}

export function exportSummaryToPdf(
  summaryRows: Array<[number, string, string, number, number, number, number, number]>,
  totalRow: [string, string, string, number, number, number, number, number]
): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  doc.setFontSize(14);
  doc.setTextColor(23, 59, 101);
  doc.text('PSG College of Arts & Science — CII&E', 40, 36);

  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text('Department-wise Submitted Reports by Quarter', 40, 52);

  const head = [['S.No', 'Stream', 'Department', 'Q1', 'Q2', 'Q3', 'Q4', 'Total']];
  const body = [...summaryRows, totalRow];

  const options: UserOptions = {
    startY: 65,
    head,
    body,
    theme: 'grid',
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [23, 59, 101], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    columnStyles: {
      0: { cellWidth: 35, halign: 'center' },
      1: { cellWidth: 55 },
      2: { cellWidth: 200 },
      3: { cellWidth: 45, halign: 'center' },
      4: { cellWidth: 45, halign: 'center' },
      5: { cellWidth: 45, halign: 'center' },
      6: { cellWidth: 45, halign: 'center' },
      7: { cellWidth: 50, halign: 'center', fontStyle: 'bold' }
    }
  };

  autoTable(doc, options);

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`IIC_Department_Summary_${stamp}.pdf`);
}

export function exportDepartmentsToExcel(depts: Department[], reports: Report[]): void {
  const headers = ['S.No', 'Aided/SF', 'Department', 'Faculty Coordinator', 'Mobile Number', 'Email', 'Reports Submitted'];
  const dataRows = depts.map((d, i) => [
    i + 1,
    d.type,
    d.name,
    d.faculty,
    d.mobile,
    d.email || '',
    reports.filter((r) => r.type === d.type && r.dept === d.name && r.faculty === d.faculty).length
  ]);

  const worksheet = XLSX.utils.aoa_to_sheet([
    ['PSG College of Arts & Science - CII&E'],
    ['Departments & Faculty Coordinators List'],
    [],
    headers,
    ...dataRows
  ]);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Departments');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `IIC_Departments_Faculty_${stamp}.xlsx`);
}
