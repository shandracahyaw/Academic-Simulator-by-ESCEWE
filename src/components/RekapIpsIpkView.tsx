import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit2,
  Eye,
  FileText,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  GradeRecord,
  LetterGrade,
  OfficialLkamRecord,
  ReferenceConfig,
  RetakeEntry,
  RetakePolicy,
  StudentProfile,
} from '../types/academic';
import {
  computeAcademicSummary,
  computeCourseGrade,
  formatGpa,
  formatScore,
  formatSemesterAcademicYear,
  LETTER_GRADE_ORDER,
} from '../utils/academicEngine';
import {
  getDeltaTextClass,
  getLetterGradeBadgeClass,
  getPaperLetterGradeBadgeClass,
} from '../utils/gradeStyles';
import {
  downloadKhsPdf,
  downloadTranskripPdf,
  UT_LOGO_URL,
} from '../utils/pdfGenerator';

interface RekapIpsIpkViewProps {
  profile: StudentProfile | null;
  grades: GradeRecord[];
  lkamRecords: OfficialLkamRecord[];
  retakes: RetakeEntry[];
  refConfig: ReferenceConfig;
  onSaveLkamRecords: (next: OfficialLkamRecord[]) => Promise<void>;
  onSaveRetakes: (next: RetakeEntry[]) => Promise<void>;
}

export const RekapIpsIpkView: React.FC<RekapIpsIpkViewProps> = ({
  profile,
  grades,
  lkamRecords,
  retakes,
  refConfig,
  onSaveLkamRecords,
  onSaveRetakes,
}) => {
  const [subTab, setSubTab] = useState<'summary' | 'lkam' | 'retake'>(
    'summary'
  );
  const [selectedKhsSemester, setSelectedKhsSemester] = useState<number>(1);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfPreviewMode, setPdfPreviewMode] = useState<
    'khs' | 'transkrip' | null
  >(null);

  const officialCalculated = useMemo(
    () => computeAcademicSummary(grades, [], 'original-only', refConfig),
    [grades, refConfig]
  );

  const [retakePolicy, setRetakePolicy] = useState<RetakePolicy>('highest');
  const retakeAdjustedSummary = useMemo(
    () => computeAcademicSummary(grades, retakes, retakePolicy, refConfig),
    [grades, retakes, retakePolicy, refConfig]
  );

  const semesterOptions = useMemo(() => {
    const maxSem = Math.max(
      8,
      ...grades.map((g) => g.semester),
      ...lkamRecords.map((l) => l.semester)
    );
    return Array.from({ length: maxSem }, (_, idx) => idx + 1);
  }, [grades, lkamRecords]);

  // LKAM CRUD State
  const [lkamEditingId, setLkamEditingId] = useState<string | null>(null);
  const [lkamSemester, setLkamSemester] = useState<number>(1);
  const [lkamSks, setLkamSks] = useState('');
  const [lkamIps, setLkamIps] = useState('');
  const [lkamIpk, setLkamIpk] = useState('');
  const [lkamCourseCode, setLkamCourseCode] = useState('');
  const [lkamCourseName, setLkamCourseName] = useState('');
  const [lkamGrade, setLkamGrade] = useState<LetterGrade | ''>('');
  const [lkamNote, setLkamNote] = useState('');
  const [lkamError, setLkamError] = useState('');

  // Retake CRUD State
  const [retakeGradeId, setRetakeGradeId] = useState<string>('');
  const [retakeSemester, setRetakeSemester] = useState<number>(2);
  const [retakeNewTuton, setRetakeNewTuton] = useState('');
  const [retakeNewUas, setRetakeNewUas] = useState('');
  const [retakeNote, setRetakeNote] = useState('');
  const [retakeError, setRetakeError] = useState('');

  const completedGrades = useMemo(
    () =>
      grades
        .filter((g) => {
          const res = computeCourseGrade(
            g.tuton,
            g.uas,
            g.sks,
            g.type,
            g.difficulty,
            refConfig
          );
          return res.isComplete;
        })
        .sort(
          (a, b) => a.semester - b.semester || a.code.localeCompare(b.code)
        ),
    [grades, refConfig]
  );

  const khsItems = useMemo(
    () =>
      officialCalculated.effectiveItems.filter(
        (item) => item.record.semester === selectedKhsSemester
      ),
    [officialCalculated.effectiveItems, selectedKhsSemester]
  );

  const khsSummary = useMemo(
    () =>
      officialCalculated.semesters.find(
        (s) => s.semester === selectedKhsSemester
      ),
    [officialCalculated.semesters, selectedKhsSemester]
  );

  const handleDownloadKhs = async () => {
    setPdfBusy(true);
    try {
      await downloadKhsPdf({
        profile,
        items: khsItems,
        semester: selectedKhsSemester,
        ips: khsSummary?.ips ?? 0,
        ipk: officialCalculated.ipk,
        totalSks: khsSummary?.totalSks ?? 0,
        totalMutu: khsSummary?.totalMutu ?? 0,
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const handleDownloadTranskrip = async () => {
    setPdfBusy(true);
    try {
      await downloadTranskripPdf({
        profile,
        items: officialCalculated.effectiveItems,
        ipk: officialCalculated.ipk,
        totalSks: officialCalculated.totalSks,
        totalMutu: officialCalculated.totalMutu,
      });
    } finally {
      setPdfBusy(false);
    }
  };

  const resetLkamForm = () => {
    setLkamEditingId(null);
    setLkamSemester(1);
    setLkamSks('');
    setLkamIps('');
    setLkamIpk('');
    setLkamCourseCode('');
    setLkamCourseName('');
    setLkamGrade('');
    setLkamNote('');
    setLkamError('');
  };

  const handleSaveLkam = async (e: React.FormEvent) => {
    e.preventDefault();
    setLkamError('');
    const sksVal = parseFloat(lkamSks);
    const ipsVal = parseFloat(lkamIps);
    const ipkVal = parseFloat(lkamIpk);

    if (!Number.isFinite(sksVal) || sksVal <= 0) {
      setLkamError('SKS resmi harus lebih besar dari 0.');
      return;
    }
    if (
      !Number.isFinite(ipsVal) ||
      ipsVal < 0 ||
      ipsVal > 4 ||
      !Number.isFinite(ipkVal) ||
      ipkVal < 0 ||
      ipkVal > 4
    ) {
      setLkamError('Nilai IPS dan IPK resmi harus di antara 0.00 dan 4.00.');
      return;
    }

    const now = new Date().toISOString();
    if (lkamEditingId) {
      const next = lkamRecords.map((r) =>
        r.id === lkamEditingId
          ? {
              ...r,
              semester: lkamSemester,
              officialSks: sksVal,
              officialIps: ipsVal,
              officialIpk: ipkVal,
              courseCode: lkamCourseCode.trim().toUpperCase(),
              courseName: lkamCourseName.trim(),
              officialGrade: lkamGrade,
              note: lkamNote.trim(),
              updatedAt: now,
            }
          : r
      );
      await onSaveLkamRecords(next);
    } else {
      const created: OfficialLkamRecord = {
        id: `lkam-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        semester: lkamSemester,
        officialSks: sksVal,
        officialIps: ipsVal,
        officialIpk: ipkVal,
        courseCode: lkamCourseCode.trim().toUpperCase(),
        courseName: lkamCourseName.trim(),
        officialGrade: lkamGrade,
        note: lkamNote.trim(),
        createdAt: now,
        updatedAt: now,
      };
      await onSaveLkamRecords([...lkamRecords, created]);
    }
    resetLkamForm();
  };

  const handleEditLkam = (rec: OfficialLkamRecord) => {
    setLkamEditingId(rec.id);
    setLkamSemester(rec.semester);
    setLkamSks(String(rec.officialSks));
    setLkamIps(String(rec.officialIps));
    setLkamIpk(String(rec.officialIpk));
    setLkamCourseCode(rec.courseCode ?? '');
    setLkamCourseName(rec.courseName ?? '');
    setLkamGrade(rec.officialGrade ?? '');
    setLkamNote(rec.note ?? '');
  };

  const handleDeleteLkam = async (id: string) => {
    await onSaveLkamRecords(lkamRecords.filter((r) => r.id !== id));
    if (lkamEditingId === id) resetLkamForm();
  };

  const handleAddRetake = async (e: React.FormEvent) => {
    e.preventDefault();
    setRetakeError('');
    const base = completedGrades.find((g) => g.id === retakeGradeId);
    if (!base) {
      setRetakeError('Pilih mata kuliah yang memiliki nilai awal.');
      return;
    }

    const tutonVal = parseFloat(retakeNewTuton.replace(',', '.'));
    const uasVal = parseFloat(retakeNewUas.replace(',', '.'));
    if (
      !Number.isFinite(tutonVal) ||
      tutonVal < 0 ||
      tutonVal > 100 ||
      !Number.isFinite(uasVal) ||
      uasVal < 0 ||
      uasVal > 100
    ) {
      setRetakeError('Nilai Tuton dan UAS mengulang harus di antara 0 dan 100.');
      return;
    }

    const oldRes = computeCourseGrade(
      base.tuton,
      base.uas,
      base.sks,
      base.type,
      base.difficulty,
      refConfig
    );
    const newRes = computeCourseGrade(
      tutonVal,
      uasVal,
      base.sks,
      base.type,
      base.difficulty,
      refConfig
    );

    if (
      !oldRes.isComplete ||
      !newRes.isComplete ||
      oldRes.na === null ||
      oldRes.letter === null ||
      oldRes.point === null ||
      newRes.na === null ||
      newRes.letter === null ||
      newRes.point === null
    ) {
      setRetakeError('Perhitungan nilai tidak valid.');
      return;
    }

    const entry: RetakeEntry = {
      id: `rtk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      gradeRecordId: base.id,
      courseCode: base.code,
      courseName: base.name,
      sks: base.sks,
      type: base.type,
      difficulty: base.difficulty,
      semesterOriginal: base.semester,
      semesterRetake: retakeSemester,
      originalTuton: base.tuton ?? 0,
      originalUas: base.uas ?? 0,
      originalNa: oldRes.na,
      originalGrade: oldRes.letter,
      originalPoint: oldRes.point,
      newTuton: tutonVal,
      newUas: uasVal,
      newNa: newRes.na,
      newGrade: newRes.letter,
      newPoint: newRes.point,
      note: retakeNote.trim(),
      createdAt: new Date().toISOString(),
    };

    await onSaveRetakes([...retakes, entry]);
    setRetakeNewTuton('');
    setRetakeNewUas('');
    setRetakeNote('');
  };

  const handleDeleteRetake = async (id: string) => {
    await onSaveRetakes(retakes.filter((r) => r.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* Header + PDF KHS & Transkrip Actions */}
      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-ut-bold text-xl text-[#0F3D8C] dark:text-[#7EB0FF]">
            Rekap IPS &amp; IPK Aktual
          </h2>
          <p className="font-ut-light text-sm text-[#4B5565] dark:text-[#9CA3AF] mt-1">
            Catatan hasil studi aktual, pembandingan LKAM resmi, manajemen
            mengulang, serta unduhan dokumen PDF KHS dan Transkrip.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <div className="flex items-center gap-1.5 bg-[#F5F6F8] dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md p-1">
            <select
              aria-label="Pilih Semester untuk KHS"
              value={selectedKhsSemester}
              onChange={(e) => setSelectedKhsSemester(Number(e.target.value))}
              className="px-2 py-1 text-xs bg-white dark:bg-[#0B0B0C] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
            >
              {semesterOptions.map((s) => (
                <option key={s} value={s}>
                  Smt {s}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setPdfPreviewMode('khs')}
              title="Pratinjau KHS"
              className="px-2 py-1.5 text-xs text-[#0F3D8C] dark:text-[#7EB0FF] hover:bg-[#EEF3FA] dark:hover:bg-[#1A2233] rounded cursor-pointer flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={handleDownloadKhs}
              className="px-3 py-1.5 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[#FFD100]" />
              <span>Download KHS</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 bg-[#FFF9DB] dark:bg-[#1E1906] border border-[#E8BD00] dark:border-[#5C4900] rounded-md p-1">
            <button
              type="button"
              onClick={() => setPdfPreviewMode('transkrip')}
              title="Pratinjau Transkrip"
              className="px-2 py-1.5 text-xs text-[#0A2960] dark:text-[#FFD100] hover:bg-[#FFD100]/40 rounded cursor-pointer flex items-center gap-1"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={pdfBusy}
              onClick={handleDownloadTranskrip}
              className="px-3 py-1.5 text-xs font-ut-bold bg-[#FFD100] hover:bg-[#E8BD00] text-[#0A2960] rounded transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Download Transkrip</span>
            </button>
          </div>
        </div>
      </section>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-1.5 bg-[#E6E8EC] dark:bg-[#141417] p-1 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('summary')}
          className={`px-4 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            subTab === 'summary'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          Rekap IPS &amp; IPK
        </button>
        <button
          type="button"
          onClick={() => setSubTab('lkam')}
          className={`px-4 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            subTab === 'lkam'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          Catatan Resmi LKAM ({lkamRecords.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('retake')}
          className={`px-4 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            subTab === 'retake'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          Manajemen Mengulang ({retakes.length})
        </button>
      </div>

      {/* SUBTAB 1: SUMMARY */}
      {subTab === 'summary' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
              <p className="text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                IPK Kumulatif Aktual
              </p>
              <p className="text-2xl font-ut-bold font-tabular text-[#0F3D8C] dark:text-[#7EB0FF] mt-1">
                {formatGpa(officialCalculated.ipk)}
              </p>
            </div>
            <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
              <p className="text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                Total SKS Aktual
              </p>
              <p className="text-2xl font-ut-bold font-tabular text-[#111827] dark:text-white mt-1">
                {officialCalculated.totalSks} SKS
              </p>
            </div>
            <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
              <p className="text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                Total Mutu Kumulatif
              </p>
              <p className="text-2xl font-ut-bold font-tabular text-[#111827] dark:text-white mt-1">
                {formatGpa(officialCalculated.totalMutu)}
              </p>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
              <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                Tabel Ringkasan Akademik per Semester (Semester 1–
                {semesterOptions[semesterOptions.length - 1]})
              </h3>
            </div>
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
                  <tr>
                    <th className="py-3 px-4">Semester</th>
                    <th className="py-3 px-4 text-right">Total SKS</th>
                    <th className="py-3 px-4 text-right">Total Mutu</th>
                    <th className="py-3 px-4 text-right">IPS</th>
                    <th className="py-3 px-4 text-right">SKS Kumulatif</th>
                    <th className="py-3 px-4 text-right">IPK</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
                  {semesterOptions.map((sem) => {
                    const found = officialCalculated.semesters.find(
                      (s) => s.semester === sem
                    );
                    return (
                      <tr
                        key={sem}
                        className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036] transition-colors"
                      >
                        <td className="py-2.5 px-4">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-sm text-xs font-ut-bold ${
                              found
                                ? 'bg-[#EEF3FA] dark:bg-[#13223E] text-[#0F3D8C] dark:text-[#7EB0FF]'
                                : 'bg-[#F3F4F6] dark:bg-[#18181D] text-[#687385] dark:text-[#9CA3AF]'
                            }`}
                          >
                            Semester {sem}
                          </span>
                        </td>
                        <td className="py-2.5 px-4 text-right font-tabular font-ut-bold text-[#111827] dark:text-white">
                          {found ? found.totalSks : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-tabular text-[#374151] dark:text-[#D1D5DB]">
                          {found ? formatGpa(found.totalMutu) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-tabular font-ut-bold bg-[#FFFDF2] dark:bg-[#191506] text-[#7A5C00] dark:text-[#FFD100]">
                          {found ? formatGpa(found.ips) : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-tabular text-[#374151] dark:text-[#D1D5DB]">
                          {found ? found.cumulativeSks : '—'}
                        </td>
                        <td className="py-2.5 px-4 text-right font-tabular font-ut-bold bg-[#EEF3FA]/60 dark:bg-[#101C36] text-[#0F3D8C] dark:text-[#7EB0FF]">
                          {found ? formatGpa(found.ipk) : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* SUBTAB 2: OFFICIAL LKAM HISTORICAL RECORDS */}
      {subTab === 'lkam' && (
        <section className="space-y-6">
          <form
            onSubmit={handleSaveLkam}
            className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-4"
          >
            <div className="border-b border-[#E6E8EC] dark:border-[#242428] pb-3 flex items-center justify-between">
              <div>
                <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
                  {lkamEditingId
                    ? 'Edit Catatan Resmi LKAM'
                    : 'Input Catatan Historis Resmi (LKAM)'}
                </h3>
                <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
                  Data LKAM disimpan terpisah dan tidak pernah tertimpa secara
                  diam-diam oleh perhitungan aplikasi.
                </p>
              </div>
              {lkamEditingId && (
                <button
                  type="button"
                  onClick={resetLkamForm}
                  className="text-xs font-ut-bold text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] cursor-pointer"
                >
                  Batal Edit
                </button>
              )}
            </div>

            {lkamError && (
              <div className="p-3 rounded bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
                {lkamError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Semester
                </label>
                <select
                  value={lkamSemester}
                  onChange={(e) => setLkamSemester(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                >
                  {semesterOptions.map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  SKS Resmi Semester
                </label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={lkamSks}
                  onChange={(e) => setLkamSks(e.target.value)}
                  placeholder="Contoh: 18"
                  className="w-full px-3 py-2 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  IPS Resmi
                </label>
                <input
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  value={lkamIps}
                  onChange={(e) => setLkamIps(e.target.value)}
                  placeholder="Contoh: 3.45"
                  className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  IPK Resmi
                </label>
                <input
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  value={lkamIpk}
                  onChange={(e) => setLkamIpk(e.target.value)}
                  placeholder="Contoh: 3.40"
                  className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Kode MK Historis (Opsional)
                </label>
                <input
                  type="text"
                  value={lkamCourseCode}
                  onChange={(e) => setLkamCourseCode(e.target.value)}
                  placeholder="Opsional"
                  className="w-full px-3 py-2 text-sm font-data-mono uppercase bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Nama MK Historis (Opsional)
                </label>
                <input
                  type="text"
                  value={lkamCourseName}
                  onChange={(e) => setLkamCourseName(e.target.value)}
                  placeholder="Opsional"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Nilai Huruf Resmi (Opsional)
                </label>
                <select
                  value={lkamGrade}
                  onChange={(e) =>
                    setLkamGrade(e.target.value as LetterGrade | '')
                  }
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                >
                  <option value="">-- Tidak diisi --</option>
                  {LETTER_GRADE_ORDER.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={lkamNote}
                  onChange={(e) => setLkamNote(e.target.value)}
                  placeholder="Misal: LKAM 2025.1"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-[#FFD100]" />
                <span>
                  {lkamEditingId
                    ? 'Perbarui Catatan LKAM'
                    : 'Simpan Catatan Resmi LKAM'}
                </span>
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
              <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                Perbandingan Catatan Resmi LKAM vs Hasil Hitung Aplikasi
              </h3>
            </div>
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
                  <tr>
                    <th className="py-3 px-4">Semester</th>
                    <th className="py-3 px-4">Sumber / MK</th>
                    <th className="py-3 px-4 text-right">SKS Resmi</th>
                    <th className="py-3 px-4 text-right">IPS Resmi</th>
                    <th className="py-3 px-4 text-right">IPK Resmi</th>
                    <th className="py-3 px-4 text-right">IPS Hitungan</th>
                    <th className="py-3 px-4 text-right">IPK Hitungan</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
                  {lkamRecords.length === 0 ? (
                    <tr>
                      <td
                        colSpan={8}
                        className="py-8 px-4 text-center text-sm text-[#687385] dark:text-[#9CA3AF]"
                      >
                        Belum ada catatan LKAM resmi yang diinput.
                      </td>
                    </tr>
                  ) : (
                    [...lkamRecords]
                      .sort((a, b) => a.semester - b.semester)
                      .map((rec) => {
                        const calc = officialCalculated.semesters.find(
                          (s) => s.semester === rec.semester
                        );
                        return (
                          <tr
                            key={rec.id}
                            className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036] transition-colors"
                          >
                            <td className="py-2.5 px-4">
                              <span className="inline-block px-2 py-0.5 rounded-sm bg-[#EEF3FA] dark:bg-[#13223E] text-xs font-tabular font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                                Smt {rec.semester}
                              </span>
                            </td>
                            <td className="py-2.5 px-4 text-xs">
                              <div className="font-ut-bold text-[#111827] dark:text-white">
                                {rec.courseCode
                                  ? `${rec.courseCode} ${
                                      rec.courseName ?? ''
                                    } (${rec.officialGrade || '-'})`
                                  : 'Ringkasan Semester Resmi'}
                              </div>
                              {rec.note && (
                                <div className="text-[#687385] dark:text-[#9CA3AF]">
                                  {rec.note}
                                </div>
                              )}
                            </td>
                            <td className="py-2.5 px-4 text-right font-tabular font-ut-bold text-[#111827] dark:text-white">
                              {rec.officialSks}
                            </td>
                            <td className="py-2.5 px-4 text-right font-data-mono font-ut-bold bg-[#FFFDF2] dark:bg-[#191506] text-[#7A5C00] dark:text-[#FFD100]">
                              {formatGpa(rec.officialIps)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-data-mono font-ut-bold bg-[#EEF3FA]/60 dark:bg-[#101C36] text-[#0F3D8C] dark:text-[#7EB0FF]">
                              {formatGpa(rec.officialIpk)}
                            </td>
                            <td className="py-2.5 px-4 text-right font-data-mono text-[#5A6577] dark:text-[#9CA3AF]">
                              {calc ? formatGpa(calc.ips) : '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right font-data-mono text-[#5A6577] dark:text-[#9CA3AF]">
                              {calc ? formatGpa(calc.ipk) : '—'}
                            </td>
                            <td className="py-2.5 px-4 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => handleEditLkam(rec)}
                                className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] dark:hover:text-[#FFD100] rounded cursor-pointer"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLkam(rec.id)}
                                className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-red-700 dark:hover:text-red-400 rounded cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* SUBTAB 3: RETAKE MANAGEMENT */}
      {subTab === 'retake' && (
        <section className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleAddRetake}
              className="lg:col-span-2 bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-4"
            >
              <div className="border-b border-[#E6E8EC] dark:border-[#242428] pb-3">
                <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
                  Catat Perbaikan / Ujian Mengulang
                </h3>
                <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
                  Nilai historis asli tetap tersimpan utuh dan tidak pernah
                  terhapus otomatis.
                </p>
              </div>

              {retakeError && (
                <div className="p-3 rounded bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
                  {retakeError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Pilih Mata Kuliah Asal
                  </label>
                  <select
                    value={retakeGradeId}
                    onChange={(e) => setRetakeGradeId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  >
                    <option value="">
                      -- Pilih mata kuliah yang diulang --
                    </option>
                    {completedGrades.map((g) => {
                      const res = computeCourseGrade(
                        g.tuton,
                        g.uas,
                        g.sks,
                        g.type,
                        g.difficulty,
                        refConfig
                      );
                      return (
                        <option key={g.id} value={g.id}>
                          Smt {g.semester} · {g.code} — {g.name} (Nilai:{' '}
                          {res.letter}, Bobot: {formatGpa(res.point ?? 0)})
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Semester Mengulang
                  </label>
                  <select
                    value={retakeSemester}
                    onChange={(e) => setRetakeSemester(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  >
                    {semesterOptions.map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={retakeNote}
                    onChange={(e) => setRetakeNote(e.target.value)}
                    placeholder="Contoh: Ujian Ulang 2026"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  />
                </div>

                <div>
                  <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                    Tuton Baru (0–100)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={retakeNewTuton}
                    onChange={(e) => setRetakeNewTuton(e.target.value)}
                    placeholder="Contoh: 84"
                    className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                    UAS Baru (0–100)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={retakeNewUas}
                    onChange={(e) => setRetakeNewUas(e.target.value)}
                    placeholder="Contoh: 78"
                    className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5 text-[#FFD100]" />
                  <span>Simpan Nilai Mengulang</span>
                </button>
              </div>
            </form>

            <div className="bg-[#FFF9DB] dark:bg-[#1E1906] border border-[#E8BD00] dark:border-[#5C4900] rounded-lg p-5 space-y-3">
              <h3 className="font-ut-bold text-sm text-[#7A5C00] dark:text-[#FFD100]">
                Skenario Kebijakan Mengulang (Hipotetis)
              </h3>
              <p className="text-xs text-[#5A6577] dark:text-[#D1D5DB]">
                Bandingkan dampak kebijakan pengakuan nilai mengulang terhadap
                IPK tanpa mengubah catatan nilai awal.
              </p>

              <select
                aria-label="Kebijakan Perhitungan Mengulang"
                value={retakePolicy}
                onChange={(e) =>
                  setRetakePolicy(e.target.value as RetakePolicy)
                }
                className="w-full px-3 py-2 text-xs bg-white dark:bg-[#0B0B0C] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
              >
                <option value="highest">Kebijakan: Ambil Nilai Terbaik</option>
                <option value="latest">Kebijakan: Ambil Nilai Terbaru</option>
                <option value="original-only">
                  Nilai Historis Asli (Tanpa Mengulang)
                </option>
              </select>

              <div className="bg-white dark:bg-[#0B0B0C] border border-[#E6E8EC] dark:border-[#242428] rounded-md p-3.5 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-[#5A6577] dark:text-[#9CA3AF]">
                    IPK Historis Asli
                  </span>
                  <span className="font-data-mono font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                    {formatGpa(officialCalculated.ipk)}
                  </span>
                </div>
                <div className="flex justify-between text-xs">
                  <span className="text-[#5A6577] dark:text-[#9CA3AF]">
                    IPK Skenario Kebijakan
                  </span>
                  <span className="font-data-mono font-ut-bold text-[#111827] dark:text-white">
                    {formatGpa(retakeAdjustedSummary.ipk)}
                  </span>
                </div>
                <div className="flex justify-between text-xs pt-2 border-t border-[#E6E8EC] dark:border-[#242428]">
                  <span className="text-[#7A5C00] dark:text-[#FFD100]">
                    Selisih Potensial
                  </span>
                  <span className="font-data-mono font-ut-bold text-[#7A5C00] dark:text-[#FFD100]">
                    {retakeAdjustedSummary.ipk - officialCalculated.ipk >= 0
                      ? '+'
                      : ''}
                    {formatGpa(
                      retakeAdjustedSummary.ipk - officialCalculated.ipk
                    )}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
              <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                Riwayat Perbaikan Nilai (Nilai Lama vs Nilai Baru)
              </h3>
            </div>
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
                  <tr>
                    <th className="py-3 px-4">Kode &amp; Nama MK</th>
                    <th className="py-3 px-4 text-center">SKS</th>
                    <th className="py-3 px-4 text-center">Nilai Lama</th>
                    <th className="py-3 px-4 text-center">Nilai Baru</th>
                    <th className="py-3 px-4 text-right">Selisih Mutu</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
                  {retakes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 px-4 text-center text-sm text-[#687385] dark:text-[#9CA3AF]"
                      >
                        Belum ada catatan perbaikan mata kuliah.
                      </td>
                    </tr>
                  ) : (
                    retakes.map((rtk) => {
                      const deltaMutu =
                        (rtk.newPoint - rtk.originalPoint) * rtk.sks;
                      return (
                        <tr
                          key={rtk.id}
                          className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036] transition-colors"
                        >
                          <td className="py-2.5 px-4">
                            <div className="font-ut-bold text-[#0F3D8C] dark:text-[#FFD100] text-xs font-data-mono">
                              {rtk.courseCode}
                            </div>
                            <div className="text-sm text-[#111827] dark:text-white">
                              {rtk.courseName}
                            </div>
                            <div className="text-xs text-[#687385] dark:text-[#9CA3AF]">
                              Smt {rtk.semesterOriginal} → Smt{' '}
                              {rtk.semesterRetake}
                              {rtk.note ? ` · ${rtk.note}` : ''}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-center font-tabular font-ut-bold">
                            {rtk.sks}
                          </td>
                          <td className="py-2.5 px-4 text-center font-tabular">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-sm text-xs font-ut-bold ${getLetterGradeBadgeClass(
                                rtk.originalGrade
                              )}`}
                            >
                              {rtk.originalGrade}
                            </span>{' '}
                            <span className="text-xs text-[#687385] dark:text-[#9CA3AF]">
                              ({formatGpa(rtk.originalPoint)})
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center font-tabular">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-sm text-xs font-ut-bold ${getLetterGradeBadgeClass(
                                rtk.newGrade
                              )}`}
                            >
                              {rtk.newGrade}
                            </span>{' '}
                            <span className="text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100]">
                              ({formatGpa(rtk.newPoint)})
                            </span>
                          </td>
                          <td
                            className={`py-2.5 px-4 text-right font-data-mono font-ut-bold ${getDeltaTextClass(
                              deltaMutu
                            )}`}
                          >
                            {deltaMutu >= 0 ? '+' : ''}
                            {formatGpa(deltaMutu)}
                          </td>
                          <td className="py-2.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteRetake(rtk.id)}
                              className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-red-700 dark:hover:text-red-400 rounded cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      )}

      {/* Aesthetic PDF Document Preview Modal (Always white A4 paper sheet) */}
      {pdfPreviewMode && (
        <div
          className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-3xl max-h-[90vh] bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg shadow-xl flex flex-col overflow-hidden">
            <div className="px-5 py-3.5 bg-[#0F3D8C] dark:bg-[#07142B] text-white flex items-center justify-between shrink-0">
              <h3 className="font-ut-bold text-sm">
                Pratinjau Dokumen PDF —{' '}
                {pdfPreviewMode === 'khs'
                  ? `KHS Semester ${selectedKhsSemester}`
                  : 'Transkrip Nilai Akademik'}
              </h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pdfBusy}
                  onClick={
                    pdfPreviewMode === 'khs'
                      ? handleDownloadKhs
                      : handleDownloadTranskrip
                  }
                  className="px-3 py-1.5 text-xs font-ut-bold bg-[#FFD100] text-[#0A2960] rounded hover:bg-[#E8BD00] cursor-pointer flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Unduh PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPdfPreviewMode(null)}
                  className="p-1 text-blue-100 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="p-6 sm:p-8 overflow-y-auto bg-[#ECEEF2] dark:bg-[#141417] flex-1">
              <div className="bg-white text-[#111827] border border-[#D6DAE2] max-w-2xl mx-auto shadow-sm overflow-hidden">
                <div className="h-2 bg-[#0F3D8C]" />
                <div className="h-1 bg-[#FFD100]" />
                <div className="p-6 sm:p-8 space-y-6">
                  <div className="flex items-center gap-4 pb-4 border-b border-[#D6DAE2]">
                    <img
                      src={UT_LOGO_URL}
                      alt="Logo Universitas Terbuka"
                      className="h-12 w-auto object-contain"
                      referrerPolicy="no-referrer"
                    />
                    <div>
                      <p className="font-ut-bold text-sm text-[#0F3D8C]">
                        UNIVERSITAS TERBUKA
                      </p>
                      <p className="font-ut-bold text-base text-[#111827]">
                        {pdfPreviewMode === 'khs'
                          ? 'KARTU HASIL STUDI (KHS)'
                          : 'TRANSKRIP NILAI AKADEMIK'}
                      </p>
                      <p className="text-xs text-[#5A6577]">
                        {pdfPreviewMode === 'khs'
                          ? `Rekapitulasi Hasil Studi Semester ${selectedKhsSemester}`
                          : 'Daftar Prestasi Akademik Kumulatif Mahasiswa'}
                      </p>
                      <p className="text-[11px] font-ut-bold text-[#0F3D8C] mt-0.5">
                        Program Sistem Paket Semester Non Tatap Muka (SIPAS
                        NON-TTM)
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#F6F8FB] border border-[#D6DAE2] rounded p-4 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div>
                      <span className="text-[#5A6577]">NIM:</span>{' '}
                      <strong className="font-data-mono text-[#111827]">
                        {profile?.nim || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#5A6577]">Fakultas:</span>{' '}
                      <strong className="text-[#111827]">
                        {profile?.fakultas || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#5A6577]">Nama:</span>{' '}
                      <strong className="text-[#111827]">
                        {profile?.nama || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#5A6577]">UT Daerah:</span>{' '}
                      <strong className="text-[#111827]">
                        {profile?.utDaerah || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#5A6577]">Program Studi:</span>{' '}
                      <strong className="text-[#111827]">
                        {profile?.prodi || '-'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#5A6577]">
                        {pdfPreviewMode === 'khs' ? 'Semester:' : 'IPK:'}
                      </span>{' '}
                      <strong className="text-[#0F3D8C] font-tabular">
                        {pdfPreviewMode === 'khs'
                          ? formatSemesterAcademicYear(selectedKhsSemester)
                          : `${formatGpa(officialCalculated.ipk)} (${
                              officialCalculated.totalSks
                            } SKS)`}
                      </strong>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse border border-[#D6DAE2]">
                      <thead>
                        <tr className="bg-[#0F3D8C] text-white">
                          <th className="py-2 px-2 border border-[#0F3D8C] text-center">
                            No
                          </th>
                          {pdfPreviewMode === 'transkrip' && (
                            <th className="py-2 px-2 border border-[#0F3D8C] text-center">
                              Smt
                            </th>
                          )}
                          <th className="py-2 px-2 border border-[#0F3D8C] text-left">
                            Kode MK
                          </th>
                          <th className="py-2 px-2 border border-[#0F3D8C] text-left">
                            Nama Mata Kuliah
                          </th>
                          <th className="py-2 px-2 border border-[#0F3D8C] text-center">
                            SKS
                          </th>
                          <th className="py-2 px-2 border border-[#0F3D8C] text-center">
                            Nilai
                          </th>
                          <th className="py-2 px-2 border border-[#0F3D8C] text-right">
                            Bobot
                          </th>
                          <th className="py-2 px-2 border border-[#0F3D8C] text-right">
                            Mutu
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(pdfPreviewMode === 'khs'
                          ? khsItems
                          : officialCalculated.effectiveItems
                        ).length === 0 ? (
                          <tr>
                            <td
                              colSpan={pdfPreviewMode === 'khs' ? 7 : 8}
                              className="py-6 px-3 text-center text-[#687385]"
                            >
                              Belum ada data nilai untuk dicetak.
                            </td>
                          </tr>
                        ) : (
                          (pdfPreviewMode === 'khs'
                            ? khsItems
                            : officialCalculated.effectiveItems
                          ).map((item, idx) => (
                            <tr
                              key={item.record.id}
                              className={idx % 2 === 1 ? 'bg-[#FAFBFD]' : ''}
                            >
                              <td className="py-1.5 px-2 border border-[#D6DAE2] text-center font-tabular">
                                {idx + 1}
                              </td>
                              {pdfPreviewMode === 'transkrip' && (
                                <td className="py-1.5 px-2 border border-[#D6DAE2] text-center font-tabular">
                                  Smt {item.record.semester}
                                </td>
                              )}
                              <td className="py-1.5 px-2 border border-[#D6DAE2] font-data-mono">
                                {item.record.code}
                              </td>
                              <td className="py-1.5 px-2 border border-[#D6DAE2]">
                                {item.record.name}
                              </td>
                              <td className="py-1.5 px-2 border border-[#D6DAE2] text-center font-tabular">
                                {item.record.sks}
                              </td>
                              <td className="py-1.5 px-2 border border-[#D6DAE2] text-center">
                                <span
                                  className={`inline-block min-w-[2.1rem] px-2 py-0.5 rounded-sm text-xs font-ut-bold ${getPaperLetterGradeBadgeClass(
                                    item.letter
                                  )}`}
                                >
                                  {item.letter}
                                </span>
                              </td>
                              <td className="py-1.5 px-2 border border-[#D6DAE2] text-right font-data-mono">
                                {formatGpa(item.point)}
                              </td>
                              <td className="py-1.5 px-2 border border-[#D6DAE2] text-right font-data-mono">
                                {formatGpa(item.mutu)}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                      <tfoot>
                        <tr className="bg-[#EEF3FA] font-ut-bold text-[#0F3D8C]">
                          <td
                            colSpan={pdfPreviewMode === 'khs' ? 3 : 4}
                            className="py-2.5 px-2.5 border border-[#D6DAE2] text-xs sm:text-sm"
                          >
                            {pdfPreviewMode === 'khs'
                              ? `Total Semester ${selectedKhsSemester}`
                              : 'Total Kumulatif'}
                          </td>
                          <td className="py-2.5 px-2 border border-[#D6DAE2] text-center font-tabular text-sm sm:text-base font-ut-bold">
                            {pdfPreviewMode === 'khs'
                              ? khsSummary?.totalSks ?? 0
                              : officialCalculated.totalSks}
                          </td>
                          <td
                            colSpan={2}
                            className="py-2.5 px-2 border border-[#D6DAE2] text-center bg-[#FFF9DB] text-[#0F3D8C] font-data-mono text-sm sm:text-base font-ut-bold whitespace-nowrap"
                          >
                            {pdfPreviewMode === 'khs'
                              ? `IPS: ${formatGpa(khsSummary?.ips ?? 0)}`
                              : `IPK: ${formatGpa(officialCalculated.ipk)}`}
                          </td>
                          <td className="py-2.5 px-2.5 border border-[#D6DAE2] text-right font-data-mono text-sm sm:text-base font-ut-bold">
                            {formatGpa(
                              pdfPreviewMode === 'khs'
                                ? khsSummary?.totalMutu ?? 0
                                : officialCalculated.totalMutu
                            )}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>

                  <div className="flex justify-end pt-4">
                    <div className="w-52 text-xs text-[#374151]">
                      <p>
                        {profile?.utDaerah
                          ? profile.utDaerah
                              .replace(/^UT\s+/i, '')
                              .replace(/^UPBJJ-UT\s+/i, '')
                          : 'Indonesia'}
                        ,{' '}
                        {new Date().toLocaleDateString('id-ID', {
                          day: 'numeric',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                      <p className="mt-1">Mahasiswa,</p>
                      <div className="h-14 border-b border-[#94A3B8]" />
                      <p className="mt-1 font-ut-bold text-[#111827]">
                        {profile?.nama || 'Nama Mahasiswa'}
                      </p>
                      <p className="text-[#5A6577] font-data-mono">
                        NIM. {profile?.nim || '-'}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Decorative 3-Color UT Wave Footer */}
                <div className="w-full leading-none pt-1">
                  <svg
                    viewBox="0 0 1200 110"
                    preserveAspectRatio="none"
                    className="w-full h-14 block"
                    aria-hidden="true"
                  >
                    <path
                      d="M0,44 C260,8 480,76 760,42 C960,18 1090,48 1200,32 L1200,110 L0,110 Z"
                      fill="#D6DAE2"
                    />
                    <path
                      d="M0,64 C220,30 470,92 780,58 C970,36 1100,66 1200,52 L1200,110 L0,110 Z"
                      fill="#FFD100"
                    />
                    <path
                      d="M0,80 C280,52 540,104 860,72 C1020,56 1120,82 1200,72 L1200,110 L0,110 Z"
                      fill="#0F3D8C"
                    />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
