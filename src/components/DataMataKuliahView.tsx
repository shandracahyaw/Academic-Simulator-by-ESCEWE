import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpDown,
  Calculator,
  CheckSquare,
  Download,
  Edit2,
  Plus,
  Search,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  Course,
  CourseStatus,
  CourseType,
  Difficulty,
} from '../types/academic';
import {
  COURSE_TYPE_OPTIONS,
  DEFAULT_SEMESTERS,
  getCourseTypeLabel,
  getDifficultyLabel,
  getStatusLabel,
} from '../utils/academicEngine';
import { exportCoursesCsv } from '../utils/csvExport';
import {
  getCourseTypeTextClass,
  getDifficultyTextClass,
  getStatusTextClass,
} from '../utils/gradeStyles';

interface DataMataKuliahViewProps {
  courses: Course[];
  onSaveCourses: (nextCourses: Course[]) => Promise<void>;
  onJumpToGradeInput: (course: Course) => void;
}

interface CourseFormState {
  semester: number;
  code: string;
  name: string;
  sks: string;
  type: CourseType;
  difficulty: Difficulty;
  status: CourseStatus;
}

const EMPTY_FORM: CourseFormState = {
  semester: 1,
  code: '',
  name: '',
  sks: '3',
  type: 'non-practical',
  difficulty: 'medium',
  status: 'planned',
};

export const DataMataKuliahView: React.FC<DataMataKuliahViewProps> = ({
  courses,
  onSaveCourses,
  onJumpToGradeInput,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSemester, setFilterSemester] = useState<string>('all');
  const [filterType, setFilterType] = useState<string>('all');
  const [filterDifficulty, setFilterDifficulty] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'code' | 'semester' | 'name' | 'sks'>(
    'semester'
  );
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CourseFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [customMaxSemester, setCustomMaxSemester] = useState(8);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkDeleteMode, setBulkDeleteMode] = useState<
    'all' | 'selected' | null
  >(null);

  const semesterOptions = useMemo(() => {
    const maxFromData = courses.reduce(
      (max, c) => Math.max(max, c.semester),
      8
    );
    const maxSem = Math.max(8, customMaxSemester, maxFromData, form.semester);
    return Array.from({ length: maxSem }, (_, idx) => idx + 1);
  }, [courses, customMaxSemester, form.semester]);

  const filteredCourses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return courses
      .filter((c) => {
        if (
          filterSemester !== 'all' &&
          c.semester !== Number(filterSemester)
        ) {
          return false;
        }
        if (filterType !== 'all' && c.type !== filterType) {
          return false;
        }
        if (filterDifficulty !== 'all' && c.difficulty !== filterDifficulty) {
          return false;
        }
        if (q) {
          return (
            c.code.toLowerCase().includes(q) ||
            c.name.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        let cmp = 0;
        if (sortBy === 'code') {
          cmp = a.code.localeCompare(b.code) || a.semester - b.semester;
        } else if (sortBy === 'semester') {
          cmp = a.semester - b.semester || a.code.localeCompare(b.code);
        } else if (sortBy === 'name') {
          cmp = a.name.localeCompare(b.name);
        } else {
          cmp = a.sks - b.sks || a.code.localeCompare(b.code);
        }
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    courses,
    searchQuery,
    filterSemester,
    filterType,
    filterDifficulty,
    sortBy,
    sortDir,
  ]);

  const totalFilteredSks = useMemo(
    () => filteredCourses.reduce((sum, c) => sum + c.sks, 0),
    [filteredCourses]
  );

  const visibleIds = useMemo(
    () => filteredCourses.map((c) => c.id),
    [filteredCourses]
  );

  const selectedVisibleCount = useMemo(
    () => visibleIds.filter((id) => selectedIds.includes(id)).length,
    [visibleIds, selectedIds]
  );

  const allVisibleSelected =
    filteredCourses.length > 0 &&
    selectedVisibleCount === filteredCourses.length;

  const toggleSelectRow = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      semester: filterSemester !== 'all' ? Number(filterSemester) : 1,
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (course: Course) => {
    setEditingId(course.id);
    setForm({
      semester: course.semester,
      code: course.code,
      name: course.name,
      sks: String(course.sks),
      type: course.type,
      difficulty: course.difficulty,
      status: course.status,
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSaveCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const codeClean = form.code.trim().toUpperCase();
    const nameClean = form.name.trim();
    const sksNum = parseFloat(form.sks);

    if (!codeClean || !nameClean) {
      setFormError('Kode dan nama mata kuliah wajib diisi.');
      return;
    }
    if (!Number.isFinite(sksNum) || sksNum <= 0) {
      setFormError('SKS harus berupa angka lebih dari 0.');
      return;
    }
    if (!Number.isInteger(form.semester) || form.semester < 1) {
      setFormError('Semester minimal 1.');
      return;
    }

    const duplicate = courses.find(
      (c) =>
        c.id !== editingId &&
        c.code.toUpperCase() === codeClean &&
        c.semester === form.semester
    );
    if (duplicate) {
      setFormError(
        `Mata kuliah dengan kode ${codeClean} sudah terdaftar pada Semester ${form.semester}.`
      );
      return;
    }

    const now = new Date().toISOString();
    if (editingId) {
      const updated = courses.map((c) =>
        c.id === editingId
          ? {
              ...c,
              semester: form.semester,
              code: codeClean,
              name: nameClean,
              sks: sksNum,
              type: form.type,
              difficulty: form.difficulty,
              status: form.status,
              updatedAt: now,
            }
          : c
      );
      await onSaveCourses(updated);
    } else {
      const newCourse: Course = {
        id: `mk-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        semester: form.semester,
        code: codeClean,
        name: nameClean,
        sks: sksNum,
        type: form.type,
        difficulty: form.difficulty,
        status: form.status,
        createdAt: now,
        updatedAt: now,
      };
      await onSaveCourses([...courses, newCourse]);
    }

    setIsModalOpen(false);
  };

  const handleDeleteCourse = async (id: string) => {
    const next = courses.filter((c) => c.id !== id);
    await onSaveCourses(next);
    setSelectedIds((prev) => prev.filter((item) => item !== id));
    setDeleteConfirmId(null);
  };

  const handleConfirmBulkDelete = async () => {
    if (bulkDeleteMode === 'all') {
      await onSaveCourses([]);
      setSelectedIds([]);
      setDeleteConfirmId(null);
    } else if (bulkDeleteMode === 'selected') {
      const selectedSet = new Set(selectedIds);
      const next = courses.filter((c) => !selectedSet.has(c.id));
      await onSaveCourses(next);
      setSelectedIds([]);
      setDeleteConfirmId(null);
    }
    setBulkDeleteMode(null);
  };

  const toggleSort = (field: 'code' | 'semester' | 'name' | 'sks') => {
    if (sortBy === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(field);
      setSortDir('asc');
    }
  };

  void DEFAULT_SEMESTERS;

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-ut-bold text-xl text-[#0F3D8C] dark:text-[#7EB0FF]">
            Data Mata Kuliah
          </h2>
          <p className="font-ut-light text-sm text-[#4B5565] dark:text-[#9CA3AF] mt-1">
            Basis data mata kuliah pribadi dari Semester 1–8 maupun semester
            lanjutan. Daftarkan mata kuliah sebelum atau sesudah pengisian nilai.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setBulkDeleteMode('selected')}
              className="px-3.5 py-2 text-xs font-ut-bold bg-rose-50 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-800 hover:bg-rose-100 dark:hover:bg-rose-900/70 text-rose-700 dark:text-rose-300 rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Hapus Terpilih ({selectedIds.length})</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setBulkDeleteMode('all')}
            disabled={courses.length === 0}
            className="px-3.5 py-2 text-xs font-ut-bold bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Hapus Semua</span>
          </button>
          <button
            type="button"
            onClick={() => exportCoursesCsv(courses)}
            disabled={courses.length === 0}
            className="px-3.5 py-2 text-xs font-ut-bold bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] hover:bg-[#F5F6F8] dark:hover:bg-[#1E1E24] disabled:opacity-50 text-[#374151] dark:text-[#E5E7EB] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor CSV</span>
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md transition-colors flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-[#FFD100]" />
            <span>Tambah Mata Kuliah</span>
          </button>
        </div>
      </section>

      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-[#687385] dark:text-[#9CA3AF] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode atau nama mata kuliah..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
            />
          </div>

          <select
            aria-label="Filter Semester"
            value={filterSemester}
            onChange={(e) => setFilterSemester(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
          >
            <option value="all">Semua Semester</option>
            {semesterOptions.map((s) => (
              <option key={s} value={s}>
                Semester {s}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Jenis Mata Kuliah"
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
          >
            <option value="all">Semua Jenis</option>
            {COURSE_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter Kesulitan"
            value={filterDifficulty}
            onChange={(e) => setFilterDifficulty(e.target.value)}
            className="px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
          >
            <option value="all">Semua Kesulitan</option>
            <option value="easy">Mudah (Easy)</option>
            <option value="medium">Sedang (Medium)</option>
            <option value="hard">Sulit (Hard)</option>
          </select>
        </div>

        <div className="mt-3 pt-3 border-t border-[#E6E8EC] dark:border-[#242428] flex flex-wrap items-center justify-between gap-2 text-xs text-[#5A6577] dark:text-[#9CA3AF]">
          <div className="flex flex-wrap items-center gap-3 font-tabular">
            <span>
              Menampilkan{' '}
              <strong className="text-[#111827] dark:text-white">
                {filteredCourses.length}
              </strong>{' '}
              dari {courses.length} mata kuliah
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Total SKS terfilter:{' '}
              <strong className="text-[#0F3D8C] dark:text-[#FFD100]">
                {totalFilteredSks} SKS
              </strong>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span>Urutkan:</span>
            <button
              type="button"
              onClick={() => toggleSort('semester')}
              className={`px-2 py-1 rounded text-xs cursor-pointer flex items-center gap-1 ${
                sortBy === 'semester'
                  ? 'bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] font-ut-bold'
                  : 'text-[#4B5565] dark:text-[#D1D5DB] hover:bg-[#F5F6F8] dark:hover:bg-[#141418]'
              }`}
            >
              <span>Semester</span>
              <ArrowUpDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => toggleSort('code')}
              className={`px-2 py-1 rounded text-xs cursor-pointer flex items-center gap-1 ${
                sortBy === 'code'
                  ? 'bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] font-ut-bold'
                  : 'text-[#4B5565] dark:text-[#D1D5DB] hover:bg-[#F5F6F8] dark:hover:bg-[#141418]'
              }`}
            >
              <span>Kode MK</span>
              <ArrowUpDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => toggleSort('name')}
              className={`px-2 py-1 rounded text-xs cursor-pointer flex items-center gap-1 ${
                sortBy === 'name'
                  ? 'bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] font-ut-bold'
                  : 'text-[#4B5565] dark:text-[#D1D5DB] hover:bg-[#F5F6F8] dark:hover:bg-[#141418]'
              }`}
            >
              <span>Nama</span>
              <ArrowUpDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => toggleSort('sks')}
              className={`px-2 py-1 rounded text-xs cursor-pointer flex items-center gap-1 ${
                sortBy === 'sks'
                  ? 'bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] font-ut-bold'
                  : 'text-[#4B5565] dark:text-[#D1D5DB] hover:bg-[#F5F6F8] dark:hover:bg-[#141418]'
              }`}
            >
              <span>SKS</span>
              <ArrowUpDown className="w-3 h-3" />
            </button>
          </div>
        </div>
      </section>

      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden shadow-xs">
        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
              <tr>
                <th className="py-3 pl-4 pr-2 w-10">
                  <button
                    type="button"
                    onClick={toggleSelectAllVisible}
                    disabled={filteredCourses.length === 0}
                    aria-label="Pilih semua mata kuliah yang tampil"
                    title="Pilih Semua"
                    className="p-0.5 text-blue-100 hover:text-[#FFD100] disabled:opacity-40 cursor-pointer flex items-center"
                  >
                    {allVisibleSelected ? (
                      <CheckSquare className="w-4 h-4 text-[#FFD100]" />
                    ) : (
                      <Square className="w-4 h-4" />
                    )}
                  </button>
                </th>
                <th className="py-3 px-3 whitespace-nowrap">Semester</th>
                <th className="py-3 px-3 whitespace-nowrap">Kode MK</th>
                <th className="py-3 px-4">Nama Mata Kuliah</th>
                <th className="py-3 px-3 text-center whitespace-nowrap">SKS</th>
                <th className="py-3 px-3 whitespace-nowrap">Jenis</th>
                <th className="py-3 px-3 whitespace-nowrap">Kesulitan</th>
                <th className="py-3 px-3 whitespace-nowrap">Status</th>
                <th className="py-3 px-4 text-right whitespace-nowrap">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
              {filteredCourses.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-12 px-4 text-center">
                    <p className="text-sm font-ut-bold text-[#374151] dark:text-[#E5E7EB]">
                      Belum ada data mata kuliah yang sesuai.
                    </p>
                    <p className="text-xs text-[#687385] dark:text-[#9CA3AF] mt-1">
                      Klik tombol &ldquo;Tambah Mata Kuliah&rdquo; untuk
                      menambahkan mata kuliah baru.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredCourses.map((course) => {
                  const isSelected = selectedIds.includes(course.id);
                  return (
                    <tr
                      key={course.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-[#FFF9DB]/70 dark:bg-[#1E1906]/70'
                          : 'odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116]'
                      } hover:bg-[#EAF1FF] dark:hover:bg-[#152036]`}
                    >
                      <td className="py-2.5 pl-4 pr-2">
                        <button
                          type="button"
                          onClick={() => toggleSelectRow(course.id)}
                          aria-label={`Pilih ${course.code}`}
                          className="p-0.5 text-[#687385] dark:text-[#9CA3AF] hover:text-[#0F3D8C] dark:hover:text-[#FFD100] cursor-pointer flex items-center"
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4 text-[#0F3D8C] dark:text-[#FFD100]" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className="inline-block px-2 py-0.5 rounded-sm bg-[#EEF3FA] dark:bg-[#13223E] text-xs font-tabular font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                          Smt {course.semester}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-data-mono text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100] whitespace-nowrap">
                        {course.code}
                      </td>
                      <td className="py-2.5 px-4 font-ut-regular text-[#111827] dark:text-[#F3F4F6] min-w-[200px]">
                        {course.name}
                      </td>
                      <td className="py-2.5 px-3 text-center font-tabular font-ut-bold text-[#111827] dark:text-white">
                        {course.sks}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-xs whitespace-nowrap ${getCourseTypeTextClass(
                          course.type
                        )}`}
                      >
                        {getCourseTypeLabel(course.type)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-xs whitespace-nowrap ${getDifficultyTextClass(
                          course.difficulty
                        )}`}
                      >
                        {getDifficultyLabel(course.difficulty)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-xs whitespace-nowrap ${getStatusTextClass(
                          course.status
                        )}`}
                      >
                        {getStatusLabel(course.status)}
                      </td>
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {deleteConfirmId === course.id ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDeleteCourse(course.id)}
                              className="px-2 py-1 text-xs font-ut-bold bg-red-600 text-white rounded hover:bg-red-700 cursor-pointer"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="px-2 py-1 text-xs bg-[#E6E8EC] dark:bg-[#242428] text-[#374151] dark:text-[#E5E7EB] rounded hover:bg-[#D6DAE2] cursor-pointer"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              title="Input Nilai Mata Kuliah Ini"
                              onClick={() => onJumpToGradeInput(course)}
                              className="p-1.5 text-[#0F3D8C] dark:text-[#FFD100] hover:bg-[#DCE7FA] dark:hover:bg-[#192847] rounded cursor-pointer"
                            >
                              <Calculator className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Edit Mata Kuliah"
                              onClick={() => openEditModal(course)}
                              className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] dark:hover:text-[#7EB0FF] hover:bg-[#E6ECF8] dark:hover:bg-[#1A202E] rounded cursor-pointer"
                            >
                              <Edit2 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              title="Hapus Mata Kuliah"
                              onClick={() => setDeleteConfirmId(course.id)}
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
            {filteredCourses.length > 0 && (
              <tfoot className="bg-[#EEF3FA] dark:bg-[#101829] border-t-2 border-[#C5D4EC] dark:border-[#253B63] text-xs font-ut-bold">
                <tr>
                  <td
                    colSpan={4}
                    className="py-2.5 px-4 text-[#0F3D8C] dark:text-[#7EB0FF]"
                  >
                    Ringkasan Daftar ({filteredCourses.length} Mata Kuliah)
                  </td>
                  <td className="py-2.5 px-3 text-center font-tabular text-[#0F3D8C] dark:text-[#FFD100]">
                    {totalFilteredSks}
                  </td>
                  <td
                    colSpan={4}
                    className="py-2.5 px-4 text-right text-[#4B5565] dark:text-[#9CA3AF] font-ut-regular"
                  >
                    {selectedIds.length > 0
                      ? `${selectedIds.length} mata kuliah dipilih`
                      : 'Klik kotak centang untuk hapus terpilih atau gunakan Hapus Semua'}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>

      {/* Bulk Delete / Delete All Confirmation Modal */}
      {bulkDeleteMode && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg shadow-lg overflow-hidden">
            <div className="px-5 py-4 bg-red-600 dark:bg-red-800 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-[#FFD100]" />
                <h3 className="font-ut-bold text-base">
                  {bulkDeleteMode === 'all'
                    ? 'Hapus Semua Data Mata Kuliah'
                    : 'Hapus Mata Kuliah Terpilih'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setBulkDeleteMode(null)}
                aria-label="Tutup konfirmasi"
                className="p-1 text-red-100 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <p className="text-sm text-[#111827] dark:text-[#F3F4F6]">
                {bulkDeleteMode === 'all' ? (
                  <>
                    Anda akan menghapus seluruh{' '}
                    <strong className="font-tabular text-red-600 dark:text-red-400">
                      {courses.length} mata kuliah
                    </strong>{' '}
                    dari daftar Data Mata Kuliah untuk memulai input dari awal.
                  </>
                ) : (
                  <>
                    Anda akan menghapus{' '}
                    <strong className="font-tabular text-red-600 dark:text-red-400">
                      {selectedIds.length} mata kuliah
                    </strong>{' '}
                    yang dipilih dari daftar Data Mata Kuliah.
                  </>
                )}
              </p>
              <p className="text-xs text-[#5A6577] dark:text-[#9CA3AF] bg-[#F5F6F8] dark:bg-[#141417] p-3 rounded border border-[#E6E8EC] dark:border-[#242428]">
                Catatan: Daftar nilai yang sudah tersimpan pada tab{' '}
                <strong>Input Nilai</strong> tidak ikut terhapus oleh tindakan
                ini.
              </p>
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setBulkDeleteMode(null)}
                  className="px-4 py-2 text-xs font-ut-bold bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] text-[#374151] dark:text-[#E5E7EB] rounded-md hover:bg-[#F5F6F8] dark:hover:bg-[#1E1E24] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkDelete}
                  className="px-4 py-2 text-xs font-ut-bold bg-red-600 hover:bg-red-700 text-white rounded-md cursor-pointer flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {bulkDeleteMode === 'all'
                      ? 'Ya, Hapus Semua'
                      : `Ya, Hapus (${selectedIds.length})`}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-lg bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg shadow-lg overflow-hidden">
            <div className="px-5 py-4 bg-[#0F3D8C] dark:bg-[#07142B] text-white flex items-center justify-between">
              <h3 className="font-ut-bold text-base">
                {editingId ? 'Edit Mata Kuliah' : 'Tambah Mata Kuliah Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                aria-label="Tutup modal"
                className="p-1 text-blue-100 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCourse} className="p-5 space-y-4">
              {formError && (
                <div className="p-3 rounded bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Semester
                  </label>
                  <div className="flex items-center gap-2">
                    <select
                      value={form.semester}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          semester: Number(e.target.value),
                        }))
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
                      title="Tambah Semester Baru (>8)"
                      className="px-2.5 py-2 text-xs font-ut-bold bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] border border-[#C5D4EC] dark:border-[#253B63] rounded-md cursor-pointer whitespace-nowrap"
                    >
                      + Smt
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
                    onChange={(e) =>
                      setForm((f) => ({ ...f, code: e.target.value }))
                    }
                    placeholder="Contoh: MSIM4101"
                    className="w-full px-3 py-2 text-sm font-data-mono uppercase bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Nama Mata Kuliah
                  </label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, name: e.target.value }))
                    }
                    placeholder="Contoh: Pengantar Sistem Informasi"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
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
                    onChange={(e) =>
                      setForm((f) => ({ ...f, sks: e.target.value }))
                    }
                    className="w-full px-3 py-2 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Jenis Mata Kuliah
                  </label>
                  <select
                    value={form.type}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        type: e.target.value as CourseType,
                      }))
                    }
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
                    Tingkat Kesulitan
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

                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        status: e.target.value as CourseStatus,
                      }))
                    }
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
                  >
                    <option value="planned">Direncanakan</option>
                    <option value="in-progress">Sedang Ditempuh</option>
                    <option value="completed">Selesai</option>
                    <option value="repeated">Mengulang</option>
                  </select>
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6E8EC] dark:border-[#242428] flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 text-xs font-ut-bold bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] text-[#374151] dark:text-[#E5E7EB] rounded-md cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer"
                >
                  {editingId ? 'Simpan Perubahan' : 'Simpan Mata Kuliah'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
