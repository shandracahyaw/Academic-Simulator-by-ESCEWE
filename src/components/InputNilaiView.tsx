import React, { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Download,
  Edit2,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  Course,
  CourseType,
  Difficulty,
  GradeRecord,
  ReferenceConfig,
} from '../types/academic';
import {
  COURSE_TYPE_OPTIONS,
  computeCourseGrade,
  DEFAULT_REFERENCE_CONFIG,
  formatGpa,
  formatScore,
  getCourseTypeLabel,
  getDifficultyLabel,
} from '../utils/academicEngine';
import { exportGradesCsv } from '../utils/csvExport';
import {
  getCourseTypeTextClass,
  getDifficultyTextClass,
  getLetterGradeBadgeClass,
} from '../utils/gradeStyles';

interface InputNilaiViewProps {
  courses: Course[];
  grades: GradeRecord[];
  refConfig: ReferenceConfig;
  preselectedCourse: Course | null;
  onClearPreselectedCourse: () => void;
  onSaveGrades: (nextGrades: GradeRecord[]) => Promise<void>;
}

interface GradeFormState {
  courseId: string;
  semester: number;
  code: string;
  name: string;
  sks: string;
  type: CourseType;
  difficulty: Difficulty;
  tuton: string;
  uas: string;
}

const INITIAL_GRADE_FORM: GradeFormState = {
  courseId: '',
  semester: 1,
  code: '',
  name: '',
  sks: '3',
  type: 'non-practical',
  difficulty: 'medium',
  tuton: '',
  uas: '',
};

export const InputNilaiView: React.FC<InputNilaiViewProps> = ({
  courses,
  grades,
  refConfig,
  preselectedCourse,
  onClearPreselectedCourse,
  onSaveGrades,
}) => {
  const [form, setForm] = useState<GradeFormState>(INITIAL_GRADE_FORM);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [savedNotice, setSavedNotice] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSemester, setFilterSemester] = useState<string>('all');
  const [customMaxSemester, setCustomMaxSemester] = useState(8);
  const [reviewRecord, setReviewRecord] = useState<GradeRecord | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedCourse) {
      const existingGrade = grades.find(
        (g) =>
          g.courseId === preselectedCourse.id ||
          (g.code.toUpperCase() === preselectedCourse.code.toUpperCase() &&
            g.semester === preselectedCourse.semester)
      );
      if (existingGrade) {
        setEditingId(existingGrade.id);
        setForm({
          courseId: existingGrade.courseId ?? preselectedCourse.id,
          semester: existingGrade.semester,
          code: existingGrade.code,
          name: existingGrade.name,
          sks: String(existingGrade.sks),
          type: existingGrade.type,
          difficulty: existingGrade.difficulty,
          tuton: existingGrade.tuton !== null ? String(existingGrade.tuton) : '',
          uas: existingGrade.uas !== null ? String(existingGrade.uas) : '',
        });
      } else {
        setEditingId(null);
        setForm({
          courseId: preselectedCourse.id,
          semester: preselectedCourse.semester,
          code: preselectedCourse.code,
          name: preselectedCourse.name,
          sks: String(preselectedCourse.sks),
          type: preselectedCourse.type,
          difficulty: preselectedCourse.difficulty,
          tuton: '',
          uas: '',
        });
      }
      onClearPreselectedCourse();
    }
  }, [preselectedCourse, grades, onClearPreselectedCourse]);

  const semesterOptions = useMemo(() => {
    const maxFromGrades = grades.reduce(
      (max, g) => Math.max(max, g.semester),
      8
    );
    const maxSem = Math.max(8, customMaxSemester, maxFromGrades, form.semester);
    return Array.from({ length: maxSem }, (_, idx) => idx + 1);
  }, [grades, customMaxSemester, form.semester]);

  const parsedTuton =
    form.tuton.trim() === '' ? null : parseFloat(form.tuton.replace(',', '.'));
  const parsedUas =
    form.uas.trim() === '' ? null : parseFloat(form.uas.replace(',', '.'));
  const parsedSks = parseFloat(form.sks);

  const livePreview = useMemo(
    () =>
      computeCourseGrade(
        parsedTuton,
        parsedUas,
        Number.isFinite(parsedSks) ? parsedSks : 0,
        form.type,
        form.difficulty,
        refConfig
      ),
    [parsedTuton, parsedUas, parsedSks, form.type, form.difficulty, refConfig]
  );

  const handleSelectCourseFromDb = (courseId: string) => {
    if (!courseId) {
      setForm((prev) => ({ ...prev, courseId: '' }));
      return;
    }
    const found = courses.find((c) => c.id === courseId);
    if (!found) return;
    setForm((prev) => ({
      ...prev,
      courseId: found.id,
      semester: found.semester,
      code: found.code,
      name: found.name,
      sks: String(found.sks),
      type: found.type,
      difficulty: found.difficulty,
      uas: found.type === 'no-uas' ? '' : prev.uas,
    }));
  };

  const handleResetForm = () => {
    setEditingId(null);
    setForm(INITIAL_GRADE_FORM);
    setFormError('');
  };

  const handleSaveGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSavedNotice('');

    const codeClean = form.code.trim().toUpperCase();
    const nameClean = form.name.trim();

    if (!codeClean || !nameClean) {
      setFormError('Kode dan nama mata kuliah wajib diisi.');
      return;
    }
    if (!Number.isFinite(parsedSks) || parsedSks <= 0) {
      setFormError('SKS harus lebih besar dari 0.');
      return;
    }
    if (
      parsedTuton !== null &&
      (!Number.isFinite(parsedTuton) || parsedTuton < 0 || parsedTuton > 100)
    ) {
      setFormError('Nilai Tuton harus berada di antara 0 dan 100.');
      return;
    }
    if (
      parsedUas !== null &&
      (!Number.isFinite(parsedUas) || parsedUas < 0 || parsedUas > 100)
    ) {
      setFormError('Nilai UAS harus berada di antara 0 dan 100.');
      return;
    }

    const duplicate = grades.find(
      (g) =>
        g.id !== editingId &&
        g.code.toUpperCase() === codeClean &&
        g.semester === form.semester
    );
    if (duplicate) {
      setFormError(
        `Nilai untuk ${codeClean} pada Semester ${form.semester} sudah ada. Silakan edit data yang sudah tersimpan.`
      );
      return;
    }

    const effectiveUasToSave = form.type === 'no-uas' ? null : parsedUas;
    const now = new Date().toISOString();
    if (editingId) {
      const next = grades.map((g) =>
        g.id === editingId
          ? {
              ...g,
              courseId: form.courseId || g.courseId,
              semester: form.semester,
              code: codeClean,
              name: nameClean,
              sks: parsedSks,
              type: form.type,
              difficulty: form.difficulty,
              tuton: parsedTuton,
              uas: effectiveUasToSave,
              updatedAt: now,
            }
          : g
      );
      await onSaveGrades(next);
      setSavedNotice(`Nilai ${codeClean} berhasil diperbarui.`);
    } else {
      const newGrade: GradeRecord = {
        id: `grd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        courseId: form.courseId || undefined,
        semester: form.semester,
        code: codeClean,
        name: nameClean,
        sks: parsedSks,
        type: form.type,
        difficulty: form.difficulty,
        tuton: parsedTuton,
        uas: effectiveUasToSave,
        createdAt: now,
        updatedAt: now,
      };
      await onSaveGrades([...grades, newGrade]);
      setSavedNotice(`Nilai ${codeClean} berhasil disimpan.`);
    }

    setTimeout(() => setSavedNotice(''), 3000);
    handleResetForm();
  };

  const handleEditRow = (record: GradeRecord) => {
    setEditingId(record.id);
    setForm({
      courseId: record.courseId ?? '',
      semester: record.semester,
      code: record.code,
      name: record.name,
      sks: String(record.sks),
      type: record.type,
      difficulty: record.difficulty,
      tuton: record.tuton !== null ? String(record.tuton) : '',
      uas: record.uas !== null ? String(record.uas) : '',
    });
    setFormError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteRow = async (id: string) => {
    const next = grades.filter((g) => g.id !== id);
    await onSaveGrades(next);
    if (editingId === id) {
      handleResetForm();
    }
    setDeleteConfirmId(null);
  };

  const filteredGrades = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...grades]
      .filter((g) => {
        if (filterSemester !== 'all' && g.semester !== Number(filterSemester)) {
          return false;
        }
        if (q) {
          return (
            g.code.toLowerCase().includes(q) ||
            g.name.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.semester - b.semester || a.code.localeCompare(b.code));
  }, [grades, searchQuery, filterSemester]);

  const activeWeight =
    refConfig.weightings[form.type] ??
    DEFAULT_REFERENCE_CONFIG.weightings[form.type];

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-ut-bold text-xl text-[#0F3D8C] dark:text-[#7EB0FF]">
            Input &amp; Perhitungan Nilai Mata Kuliah
          </h2>
          <p className="font-ut-light text-sm text-[#4B5565] dark:text-[#9CA3AF] mt-1">
            Masukkan nilai Tuton dan UAS (mendukung desimal). Nilai Akhir (NA),
            Nilai Huruf, Bobot, dan Total Mutu dihitung otomatis.
          </p>
        </div>

        <button
          type="button"
          onClick={() => exportGradesCsv(grades, refConfig)}
          disabled={grades.length === 0}
          className="px-3.5 py-2 text-xs font-ut-bold bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] hover:bg-[#F5F6F8] dark:hover:bg-[#1E1E24] disabled:opacity-50 text-[#374151] dark:text-[#E5E7EB] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Ekspor Nilai CSV</span>
        </button>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSaveGrade}
          className="lg:col-span-2 bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#E6E8EC] dark:border-[#242428] pb-3">
            <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
              {editingId ? 'Edit Data Nilai' : 'Formulir Input Nilai'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={handleResetForm}
                className="text-xs font-ut-bold text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] dark:hover:text-[#FFD100] cursor-pointer"
              >
                Batal Edit
              </button>
            )}
          </div>

          {formError && (
            <div className="p-3 rounded bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
              {formError}
            </div>
          )}
          {savedNotice && (
            <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{savedNotice}</span>
            </div>
          )}

          {courses.length > 0 && !editingId && (
            <div className="p-3 rounded-md bg-[#F5F6F8] dark:bg-[#141417] border border-[#E6E8EC] dark:border-[#242428]">
              <label
                htmlFor="course-db-picker"
                className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
              >
                Ambil Cepat dari Data Mata Kuliah (Opsional)
              </label>
              <select
                id="course-db-picker"
                value={form.courseId}
                onChange={(e) => handleSelectCourseFromDb(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0B0B0C] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
              >
                <option value="">
                  -- Isi manual atau pilih mata kuliah terdaftar --
                </option>
                {courses
                  .slice()
                  .sort(
                    (a, b) =>
                      a.semester - b.semester || a.code.localeCompare(b.code)
                  )
                  .map((c) => (
                    <option key={c.id} value={c.id}>
                      Smt {c.semester} · {c.code} — {c.name} ({c.sks} SKS)
                    </option>
                  ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                Semester
              </label>
              <div className="flex items-center gap-1.5">
                <select
                  value={form.semester}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, semester: Number(e.target.value) }))
                  }
                  className="flex-1 px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
                >
                  {semesterOptions.map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const nextSem =
                      semesterOptions[semesterOptions.length - 1] + 1;
                    setCustomMaxSemester(nextSem);
                    setForm((f) => ({ ...f, semester: nextSem }));
                  }}
                  className="px-2 py-2 text-xs font-ut-bold bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] border border-[#C5D4EC] dark:border-[#253B63] rounded-md cursor-pointer"
                >
                  +
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                Kode Mata Kuliah
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                placeholder="MSIM4101"
                className="w-full px-3 py-2 text-sm font-data-mono uppercase bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                SKS
              </label>
              <input
                type="number"
                min="1"
                max="12"
                step="1"
                value={form.sks}
                onChange={(e) => setForm((f) => ({ ...f, sks: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
                required
              />
            </div>

            <div className="sm:col-span-2 md:col-span-3">
              <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                Nama Mata Kuliah
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Masukkan nama mata kuliah"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                Jenis Mata Kuliah
              </label>
              <select
                value={form.type}
                onChange={(e) => {
                  const nextType = e.target.value as CourseType;
                  setForm((f) => ({
                    ...f,
                    type: nextType,
                    uas: nextType === 'no-uas' ? '' : f.uas,
                  }));
                }}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
              >
                {COURSE_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                Kategori Kesulitan
              </label>
              <select
                value={form.difficulty}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    difficulty: e.target.value as Difficulty,
                  }))
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
              >
                <option value="easy">Mudah (Easy)</option>
                <option value="medium">Sedang (Medium)</option>
                <option value="hard">Sulit (Hard)</option>
              </select>
            </div>

            <div className="hidden md:block" />

            <div>
              <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                Nilai Tuton (0–100)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={form.tuton}
                onChange={(e) =>
                  setForm((f) => ({ ...f, tuton: e.target.value }))
                }
                placeholder="Contoh: 85.5"
                className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border-2 border-[#C5D4EC] dark:border-[#304878] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
              />
            </div>

            <div>
              <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                Nilai UAS {form.type === 'no-uas' ? '(Tanpa UAS)' : '(0–100)'}
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                disabled={form.type === 'no-uas'}
                value={form.type === 'no-uas' ? '' : form.uas}
                onChange={(e) => setForm((f) => ({ ...f, uas: e.target.value }))}
                placeholder={
                  form.type === 'no-uas'
                    ? 'Tidak diperlukan (Tanpa UAS)'
                    : 'Contoh: 76.25'
                }
                className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] disabled:bg-[#F3F4F6] dark:disabled:bg-[#18181D] disabled:text-[#687385] disabled:cursor-not-allowed text-[#111827] dark:text-[#F3F4F6] border-2 border-[#C5D4EC] dark:border-[#304878] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E6E8EC] dark:border-[#242428] flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#5A6577] dark:text-[#9CA3AF]">
              Bobot aktif: Tuton {activeWeight.tutonWeight}% + UAS{' '}
              {activeWeight.uasWeight}%
            </p>
            <div className="flex items-center gap-2">
              {editingId && (
                <button
                  type="button"
                  onClick={handleResetForm}
                  className="px-3.5 py-2 text-xs font-ut-bold bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] text-[#374151] dark:text-[#E5E7EB] rounded-md hover:bg-[#F5F6F8] cursor-pointer"
                >
                  Batal
                </button>
              )}
              <button
                type="submit"
                className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-[#FFD100]" />
                <span>{editingId ? 'Perbarui Nilai' : 'Simpan Nilai'}</span>
              </button>
            </div>
          </div>
        </form>

        {/* Read-Only Auto-Calculated Preview Panel */}
        <div className="bg-[#EEF3FA] dark:bg-[#0F1522] border border-[#C5D4EC] dark:border-[#253B63] rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 pb-3 border-b border-[#C5D4EC] dark:border-[#253B63]">
              <Calculator className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
              <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                Hasil Perhitungan Otomatis
              </h3>
            </div>

            {livePreview.error ? (
              <p className="mt-4 text-xs text-red-700 dark:text-red-400 font-ut-bold">
                {livePreview.error}
              </p>
            ) : !livePreview.isComplete ? (
              <div className="mt-5 space-y-2 text-xs text-[#4B5565] dark:text-[#D1D5DB]">
                <p className="font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                  Menunggu kelengkapan input
                </p>
                <p>
                  {form.type === 'no-uas'
                    ? 'Isi nilai Tuton (0–100) untuk mata kuliah Tanpa UAS agar NA, Nilai Huruf, Bobot, dan Total Mutu dihitung otomatis.'
                    : 'Isi nilai Tuton dan UAS (0–100) untuk menghitung NA, Nilai Huruf, Bobot, dan Total Mutu secara otomatis. Data belum lengkap tidak dihitung ke dalam IPS/IPK.'}
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <div className="bg-white dark:bg-[#0B0B0C] border border-[#C5D4EC] dark:border-[#242428] rounded-md p-3.5 flex items-center justify-between">
                  <span className="text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                    Nilai Akhir (NA)
                  </span>
                  <span className="text-lg font-ut-bold font-data-mono text-[#111827] dark:text-white">
                    {formatScore(livePreview.na ?? 0)}
                  </span>
                </div>

                <div className="bg-white dark:bg-[#0B0B0C] border border-[#C5D4EC] dark:border-[#242428] rounded-md p-3.5 flex items-center justify-between">
                  <span className="text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                    Nilai Huruf
                  </span>
                  <span className="text-2xl font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                    {livePreview.letter}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="bg-white dark:bg-[#0B0B0C] border border-[#C5D4EC] dark:border-[#242428] rounded-md p-3">
                    <span className="block text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                      Bobot
                    </span>
                    <span className="text-base font-ut-bold font-data-mono text-[#111827] dark:text-white">
                      {formatGpa(livePreview.point ?? 0)}
                    </span>
                  </div>
                  <div className="bg-[#FFF9DB] dark:bg-[#1E1906] border border-[#E8BD00] dark:border-[#5C4900] rounded-md p-3">
                    <span className="block text-xs text-[#7A5C00] dark:text-[#FFD100]">
                      Total Mutu
                    </span>
                    <span className="text-base font-ut-bold font-data-mono text-[#111827] dark:text-white">
                      {formatGpa(livePreview.mutu ?? 0)}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          <p className="mt-4 pt-3 border-t border-[#C5D4EC] dark:border-[#253B63] text-xs font-ut-light text-[#4B5565] dark:text-[#9CA3AF]">
            Rumus: ({activeWeight.tutonWeight}% × Tuton) + (
            {activeWeight.uasWeight}% × UAS) → Kategori{' '}
            <strong>{getDifficultyLabel(form.difficulty)}</strong>.
          </p>
        </div>
      </section>

      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
        <div className="p-4 border-b border-[#E6E8EC] dark:border-[#242428] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
            Daftar Nilai Tersimpan ({filteredGrades.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#687385] dark:text-[#9CA3AF] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kode/nama..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
              />
            </div>
            <select
              aria-label="Filter semester daftar nilai"
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
            >
              <option value="all">Semua Semester</option>
              {semesterOptions.map((s) => (
                <option key={s} value={s}>
                  Semester {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
              <tr>
                <th className="py-3 px-3 whitespace-nowrap">Smt</th>
                <th className="py-3 px-3 whitespace-nowrap">Kode MK</th>
                <th className="py-3 px-3">Nama Mata Kuliah</th>
                <th className="py-3 px-3 text-center">SKS</th>
                <th className="py-3 px-3 whitespace-nowrap">Jenis</th>
                <th className="py-3 px-3 whitespace-nowrap">Kesulitan</th>
                <th className="py-3 px-3 text-right">Tuton</th>
                <th className="py-3 px-3 text-right">UAS</th>
                <th className="py-3 px-3 text-right">NA</th>
                <th className="py-3 px-3 text-center">Huruf</th>
                <th className="py-3 px-3 text-right">Bobot</th>
                <th className="py-3 px-3 text-right">Mutu</th>
                <th className="py-3 px-3 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
              {filteredGrades.length === 0 ? (
                <tr>
                  <td
                    colSpan={13}
                    className="py-10 px-4 text-center text-sm text-[#687385] dark:text-[#9CA3AF]"
                  >
                    Belum ada nilai mata kuliah yang tercatat.
                  </td>
                </tr>
              ) : (
                filteredGrades.map((g) => {
                  const res = computeCourseGrade(
                    g.tuton,
                    g.uas,
                    g.sks,
                    g.type,
                    g.difficulty,
                    refConfig
                  );
                  return (
                    <tr
                      key={g.id}
                      className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036] transition-colors"
                    >
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded-sm bg-[#EEF3FA] dark:bg-[#13223E] text-xs font-tabular font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                          Smt {g.semester}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-data-mono text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100] whitespace-nowrap">
                        {g.code}
                      </td>
                      <td className="py-2.5 px-3 min-w-[180px] text-[#111827] dark:text-[#F3F4F6]">
                        {g.name}
                      </td>
                      <td className="py-2.5 px-3 text-center font-tabular font-ut-bold text-[#111827] dark:text-white">
                        {g.sks}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-xs whitespace-nowrap ${getCourseTypeTextClass(
                          g.type
                        )}`}
                      >
                        {getCourseTypeLabel(g.type)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-xs whitespace-nowrap ${getDifficultyTextClass(
                          g.difficulty
                        )}`}
                      >
                        {getDifficultyLabel(g.difficulty)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-data-mono text-xs text-[#374151] dark:text-[#D1D5DB]">
                        {g.tuton !== null ? formatScore(g.tuton) : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-data-mono text-xs text-[#374151] dark:text-[#D1D5DB]">
                        {g.uas !== null
                          ? formatScore(g.uas)
                          : g.type === 'no-uas'
                          ? '—'
                          : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-data-mono text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                        {res.na !== null ? formatScore(res.na) : 'Belum'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <span
                          className={`inline-block min-w-[2.1rem] px-2 py-0.5 rounded-sm text-xs font-ut-bold ${getLetterGradeBadgeClass(
                            res.letter
                          )}`}
                        >
                          {res.letter ?? '-'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-data-mono text-xs text-[#374151] dark:text-[#D1D5DB]">
                        {res.point !== null ? formatGpa(res.point) : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-data-mono text-xs font-ut-bold bg-[#FFFDF2] dark:bg-[#191506] text-[#7A5C00] dark:text-[#FFD100]">
                        {res.mutu !== null ? formatGpa(res.mutu) : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap">
                        {deleteConfirmId === g.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(g.id)}
                              className="px-2 py-1 text-xs font-ut-bold bg-red-600 text-white rounded cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-2 py-1 text-xs bg-[#E6E8EC] dark:bg-[#242428] text-[#374151] dark:text-[#E5E7EB] rounded cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Tinjau Rincian Perhitungan"
                              onClick={() => setReviewRecord(g)}
                              className="p-1.5 text-[#0F3D8C] dark:text-[#7EB0FF] hover:bg-[#DCE7FA] dark:hover:bg-[#192847] rounded cursor-pointer"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Edit Nilai"
                              onClick={() => handleEditRow(g)}
                              className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] dark:hover:text-[#FFD100] hover:bg-[#E6ECF8] dark:hover:bg-[#1A202E] rounded cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Hapus Nilai"
                              onClick={() => setDeleteConfirmId(g.id)}
                              className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredGrades.length > 0 && (
              <tfoot className="bg-[#EEF3FA] dark:bg-[#101829] border-t-2 border-[#C5D4EC] dark:border-[#253B63] text-xs font-ut-bold">
                <tr>
                  <td
                    colSpan={3}
                    className="py-2.5 px-3 text-[#0F3D8C] dark:text-[#7EB0FF]"
                  >
                    Total ({filteredGrades.length} Mata Kuliah)
                  </td>
                  <td className="py-2.5 px-3 text-center font-tabular text-[#0F3D8C] dark:text-[#FFD100]">
                    {filteredGrades.reduce((sum, g) => sum + g.sks, 0)}
                  </td>
                  <td colSpan={7} />
                  <td className="py-2.5 px-3 text-right font-data-mono text-[#7A5C00] dark:text-[#FFD100]">
                    {formatGpa(
                      filteredGrades.reduce((sum, g) => {
                        const r = computeCourseGrade(
                          g.tuton,
                          g.uas,
                          g.sks,
                          g.type,
                          g.difficulty,
                          refConfig
                        );
                        return sum + (r.mutu ?? 0);
                      }, 0)
                    )}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {reviewRecord && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg shadow-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#0F3D8C] dark:bg-[#07142B] text-white flex items-center justify-between">
              <h3 className="font-ut-bold text-base">
                Rincian Perhitungan Nilai
              </h3>
              <button
                type="button"
                onClick={() => setReviewRecord(null)}
                className="p-1 text-blue-100 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-3 text-sm">
              <div>
                <p className="font-data-mono text-xs text-[#0F3D8C] dark:text-[#7EB0FF]">
                  {reviewRecord.code} · Semester {reviewRecord.semester}
                </p>
                <p className="font-ut-bold text-base text-[#111827] dark:text-white">
                  {reviewRecord.name}
                </p>
                <p className="text-xs text-[#5A6577] dark:text-[#9CA3AF] mt-0.5">
                  {reviewRecord.sks} SKS ·{' '}
                  {getCourseTypeLabel(reviewRecord.type)} · Kesulitan{' '}
                  {getDifficultyLabel(reviewRecord.difficulty)}
                </p>
              </div>
              {(() => {
                const res = computeCourseGrade(
                  reviewRecord.tuton,
                  reviewRecord.uas,
                  reviewRecord.sks,
                  reviewRecord.type,
                  reviewRecord.difficulty,
                  refConfig
                );
                const w =
                  refConfig.weightings[reviewRecord.type] ??
                  DEFAULT_REFERENCE_CONFIG.weightings[reviewRecord.type];
                if (!res.isComplete) {
                  return (
                    <p className="p-3 bg-[#F5F6F8] dark:bg-[#141417] rounded text-xs text-[#4B5565] dark:text-[#D1D5DB]">
                      Nilai belum lengkap (Tuton atau UAS masih kosong), sehingga
                      tidak diikutsertakan dalam perhitungan IPS/IPK.
                    </p>
                  );
                }
                return (
                  <div className="space-y-2 border-t border-[#E6E8EC] dark:border-[#242428] pt-3 font-tabular text-xs">
                    <div className="flex justify-between">
                      <span className="text-[#5A6577] dark:text-[#9CA3AF]">
                        Kontribusi Tuton ({w.tutonWeight}% ×{' '}
                        {reviewRecord.tuton})
                      </span>
                      <span className="font-data-mono">
                        {formatScore(
                          ((reviewRecord.tuton ?? 0) * w.tutonWeight) / 100
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5A6577] dark:text-[#9CA3AF]">
                        {reviewRecord.type === 'no-uas'
                          ? `Kontribusi UAS (${w.uasWeight}% · Tanpa UAS)`
                          : `Kontribusi UAS (${w.uasWeight}% × ${reviewRecord.uas})`}
                      </span>
                      <span className="font-data-mono">
                        {formatScore(
                          ((reviewRecord.uas ?? 0) * w.uasWeight) / 100
                        )}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#E6E8EC] dark:border-[#242428] font-ut-bold text-sm">
                      <span>Nilai Akhir (NA)</span>
                      <span className="font-data-mono">
                        {formatScore(res.na ?? 0)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#5A6577] dark:text-[#9CA3AF]">
                        Konversi Huruf (
                        {getDifficultyLabel(reviewRecord.difficulty)})
                      </span>
                      <span className="font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                        {res.letter} (Bobot {formatGpa(res.point ?? 0)})
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[#E6E8EC] dark:border-[#242428] font-ut-bold text-sm text-[#0F3D8C] dark:text-[#FFD100]">
                      <span>
                        Total Mutu ({reviewRecord.sks} ×{' '}
                        {formatGpa(res.point ?? 0)})
                      </span>
                      <span className="font-data-mono">
                        {formatGpa(res.mutu ?? 0)}
                      </span>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
