import { Course, GradeRecord, ReferenceConfig } from '../types/academic';
import {
  computeCourseGrade,
  formatGpa,
  formatScore,
  getCourseTypeLabel,
  getDifficultyLabel,
  getStatusLabel,
} from './academicEngine';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (str.includes(',') || str.includes('"') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function triggerCsvDownload(filename: string, csvContent: string): void {
  const blob = new Blob(['\uFEFF' + csvContent], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportCoursesCsv(courses: Course[]): void {
  const headers = [
    'Semester',
    'Kode MK',
    'Nama Mata Kuliah',
    'SKS',
    'Jenis',
    'Kesulitan',
    'Status',
  ];
  const sorted = [...courses].sort(
    (a, b) => a.code.localeCompare(b.code) || a.semester - b.semester
  );
  const rows = sorted.map((c) => [
    c.semester,
    c.code,
    c.name,
    c.sks,
    getCourseTypeLabel(c.type),
    getDifficultyLabel(c.difficulty),
    getStatusLabel(c.status),
  ]);
  const csv = [headers, ...rows]
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\n');
  triggerCsvDownload('UT_Data_Mata_Kuliah.csv', csv);
}

export function exportGradesCsv(
  grades: GradeRecord[],
  ref: ReferenceConfig
): void {
  const headers = [
    'Semester',
    'Kode MK',
    'Nama Mata Kuliah',
    'SKS',
    'Jenis',
    'Kesulitan',
    'Tuton',
    'UAS',
    'NA',
    'Nilai Huruf',
    'Bobot',
    'Total Mutu',
  ];
  const sorted = [...grades].sort(
    (a, b) => a.code.localeCompare(b.code) || a.semester - b.semester
  );
  const rows = sorted.map((g) => {
    const res = computeCourseGrade(
      g.tuton,
      g.uas,
      g.sks,
      g.type,
      g.difficulty,
      ref
    );
    return [
      g.semester,
      g.code,
      g.name,
      g.sks,
      getCourseTypeLabel(g.type),
      getDifficultyLabel(g.difficulty),
      g.tuton ?? '',
      g.uas ?? '',
      res.na !== null ? formatScore(res.na) : '',
      res.letter ?? '',
      res.point !== null ? formatGpa(res.point) : '',
      res.mutu !== null ? formatGpa(res.mutu) : '',
    ];
  });
  const csv = [headers, ...rows]
    .map((r) => r.map(escapeCsvCell).join(','))
    .join('\n');
  triggerCsvDownload('UT_Rekap_Nilai_Mata_Kuliah.csv', csv);
}
