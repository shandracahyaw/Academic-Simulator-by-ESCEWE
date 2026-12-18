import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Edit3,
  FlaskConical,
  Plus,
  Sliders,
  Target,
  Trash2,
  XCircle,
} from 'lucide-react';
import {
  CourseType,
  Difficulty,
  GradeRecord,
  LetterGrade,
  ReferenceConfig,
  SimulationCourse,
  SimulationRetakeItem,
  SimulationScenario,
} from '../types/academic';
import {
  COURSE_TYPE_OPTIONS,
  calculateMinRequiredUas,
  calculateTargetGpaPlan,
  computeAcademicSummary,
  computeCourseGrade,
  formatGpa,
  formatScore,
  getCourseTypeLabel,
  getDifficultyLabel,
  LETTER_GRADE_ORDER,
} from '../utils/academicEngine';
import {
  getCourseTypeTextClass,
  getDeltaTextClass,
  getDifficultyTextClass,
  getLetterGradeBadgeClass,
} from '../utils/gradeStyles';

interface SimulasiAkademikViewProps {
  grades: GradeRecord[];
  scenarios: SimulationScenario[];
  refConfig: ReferenceConfig;
  targetTotalSks: number;
  onSaveScenarios: (next: SimulationScenario[]) => Promise<void>;
}

export const SimulasiAkademikView: React.FC<SimulasiAkademikViewProps> = ({
  grades,
  scenarios,
  refConfig,
  targetTotalSks,
  onSaveScenarios,
}) => {
  const actualSummary = useMemo(
    () => computeAcademicSummary(grades, [], 'original-only', refConfig),
    [grades, refConfig]
  );

  const [activeScenarioId, setActiveScenarioId] = useState<string>(
    scenarios[0]?.id ?? ''
  );
  const [simSection, setSimSection] = useState<
    'future' | 'uas' | 'retake' | 'target' | 'compare'
  >('future');

  const [newScenarioName, setNewScenarioName] = useState('');
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameText, setRenameText] = useState('');

  const [fcSemester, setFcSemester] = useState<number>(5);
  const [fcCode, setFcCode] = useState('');
  const [fcName, setFcName] = useState('');
  const [fcSks, setFcSks] = useState('3');
  const [fcType, setFcType] = useState<CourseType>('non-practical');
  const [fcDifficulty, setFcDifficulty] = useState<Difficulty>('medium');
  const [fcTuton, setFcTuton] = useState('85');
  const [fcUas, setFcUas] = useState('75');
  const [customMaxSimSem, setCustomMaxSimSem] = useState(8);

  const [uasSimType, setUasSimType] = useState<CourseType>('non-practical');
  const [uasSimDiff, setUasSimDiff] = useState<Difficulty>('medium');
  const [uasSimTuton, setUasSimTuton] = useState<number>(85);
  const [uasSimScore, setUasSimScore] = useState<number>(75);
  const [uasSimTargetGrade, setUasSimTargetGrade] = useState<LetterGrade>('A');

  const [retakeGradeId, setRetakeGradeId] = useState<string>('');
  const [retakeSimTuton, setRetakeSimTuton] = useState('85');
  const [retakeSimUas, setRetakeSimUas] = useState('80');

  const [targetIpkInput, setTargetIpkInput] = useState('3.40');
  const [remainingSksInput, setRemainingSksInput] = useState(() =>
    String(Math.max(18, targetTotalSks - actualSummary.totalSks))
  );

  const activeScenario = useMemo(
    () =>
      scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0] ?? null,
    [scenarios, activeScenarioId]
  );

  const simSemesterOptions = useMemo(() => {
    const maxFromFc =
      activeScenario?.futureCourses.reduce(
        (m, c) => Math.max(m, c.semester),
        8
      ) ?? 8;
    const maxSem = Math.max(8, customMaxSimSem, maxFromFc);
    return Array.from({ length: maxSem }, (_, idx) => idx + 1);
  }, [activeScenario, customMaxSimSem]);

  const computeScenarioMetrics = (scenario: SimulationScenario) => {
    let projectedMutu = actualSummary.totalMutu;
    let projectedSks = actualSummary.totalSks;

    let retakeMutuDelta = 0;
    for (const r of scenario.retakeSimulations) {
      const res = computeCourseGrade(
        r.targetTuton,
        r.targetUas,
        r.sks,
        r.type,
        r.difficulty,
        refConfig
      );
      if (res.isComplete && res.point !== null) {
        const delta = (res.point - r.originalPoint) * r.sks;
        retakeMutuDelta += delta;
        projectedMutu += delta;
      }
    }

    const futureBySem = new Map<
      number,
      { sks: number; mutu: number; count: number }
    >();
    let totalFutureSks = 0;
    let totalFutureMutu = 0;

    for (const fc of scenario.futureCourses) {
      const res = computeCourseGrade(
        fc.tuton,
        fc.uas,
        fc.sks,
        fc.type,
        fc.difficulty,
        refConfig
      );
      if (res.isComplete && res.mutu !== null) {
        totalFutureSks += fc.sks;
        totalFutureMutu += res.mutu;
        const curr = futureBySem.get(fc.semester) ?? {
          sks: 0,
          mutu: 0,
          count: 0,
        };
        curr.sks += fc.sks;
        curr.mutu += res.mutu;
        curr.count += 1;
        futureBySem.set(fc.semester, curr);
      }
    }

    projectedSks += totalFutureSks;
    projectedMutu += totalFutureMutu;
    const projectedIpk = projectedSks > 0 ? projectedMutu / projectedSks : 0;

    const semesterProjections = Array.from(futureBySem.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([sem, info]) => ({
        semester: sem,
        sks: info.sks,
        mutu: info.mutu,
        ips: info.sks > 0 ? info.mutu / info.sks : 0,
        count: info.count,
      }));

    return {
      projectedSks,
      projectedMutu,
      projectedIpk,
      totalFutureSks,
      totalFutureMutu,
      retakeMutuDelta,
      semesterProjections,
      deltaIpk: projectedIpk - actualSummary.ipk,
    };
  };

  const activeMetrics = useMemo(
    () => (activeScenario ? computeScenarioMetrics(activeScenario) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeScenario, actualSummary, refConfig]
  );

  const handleCreateScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newScenarioName.trim();
    if (!clean) return;
    const now = new Date().toISOString();
    const created: SimulationScenario = {
      id: `scn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: clean,
      description: 'Skenario simulasi kustom.',
      futureCourses: [],
      retakeSimulations: [],
      createdAt: now,
      updatedAt: now,
    };
    const next = [...scenarios, created];
    await onSaveScenarios(next);
    setActiveScenarioId(created.id);
    setNewScenarioName('');
  };

  const handleDuplicateScenario = async (scn: SimulationScenario) => {
    const now = new Date().toISOString();
    const copy: SimulationScenario = {
      ...JSON.parse(JSON.stringify(scn)),
      id: `scn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${scn.name} (Salinan)`,
      createdAt: now,
      updatedAt: now,
    };
    await onSaveScenarios([...scenarios, copy]);
    setActiveScenarioId(copy.id);
  };

  const handleRenameScenario = async (id: string) => {
    const clean = renameText.trim();
    if (!clean) return;
    const next = scenarios.map((s) =>
      s.id === id ? { ...s, name: clean, updatedAt: new Date().toISOString() } : s
    );
    await onSaveScenarios(next);
    setRenamingId(null);
  };

  const handleDeleteScenario = async (id: string) => {
    if (scenarios.length <= 1) return;
    const next = scenarios.filter((s) => s.id !== id);
    await onSaveScenarios(next);
    if (activeScenarioId === id && next[0]) {
      setActiveScenarioId(next[0].id);
    }
  };

  const updateActiveScenario = async (
    updater: (scn: SimulationScenario) => SimulationScenario
  ) => {
    if (!activeScenario) return;
    const next = scenarios.map((s) =>
      s.id === activeScenario.id
        ? { ...updater(s), updatedAt: new Date().toISOString() }
        : s
    );
    await onSaveScenarios(next);
  };

  const handleAddFutureCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeScenario) return;
    const sksVal = parseFloat(fcSks);
    const tutonVal = parseFloat(fcTuton.replace(',', '.'));
    const requiresUas = fcType !== 'no-uas';
    const uasVal =
      !requiresUas && fcUas.trim() === ''
        ? null
        : parseFloat(fcUas.replace(',', '.'));
    if (
      !fcCode.trim() ||
      !fcName.trim() ||
      !Number.isFinite(sksVal) ||
      sksVal <= 0 ||
      !Number.isFinite(tutonVal) ||
      tutonVal < 0 ||
      tutonVal > 100 ||
      (requiresUas &&
        (uasVal === null ||
          !Number.isFinite(uasVal) ||
          uasVal < 0 ||
          uasVal > 100))
    ) {
      return;
    }

    const item: SimulationCourse = {
      id: `sfc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      semester: fcSemester,
      code: fcCode.trim().toUpperCase(),
      name: fcName.trim(),
      sks: sksVal,
      type: fcType,
      difficulty: fcDifficulty,
      tuton: tutonVal,
      uas: requiresUas ? uasVal : null,
    };

    await updateActiveScenario((s) => ({
      ...s,
      futureCourses: [...s.futureCourses, item],
    }));

    setFcCode('');
    setFcName('');
  };

  const handleDeleteFutureCourse = async (itemId: string) => {
    await updateActiveScenario((s) => ({
      ...s,
      futureCourses: s.futureCourses.filter((c) => c.id !== itemId),
    }));
  };

  const completedActualItems = useMemo(
    () =>
      computeAcademicSummary(grades, [], 'original-only', refConfig)
        .effectiveItems,
    [grades, refConfig]
  );

  const handleAddRetakeSim = async (e: React.FormEvent) => {
    e.preventDefault();
    const chosen = completedActualItems.find(
      (it) => it.record.id === retakeGradeId
    );
    if (!chosen) return;
    const tutonVal = parseFloat(retakeSimTuton.replace(',', '.'));
    const uasVal = parseFloat(retakeSimUas.replace(',', '.'));
    if (
      !Number.isFinite(tutonVal) ||
      tutonVal < 0 ||
      tutonVal > 100 ||
      !Number.isFinite(uasVal) ||
      uasVal < 0 ||
      uasVal > 100
    ) {
      return;
    }

    const item: SimulationRetakeItem = {
      id: `srtk-${Date.now()}`,
      gradeRecordId: chosen.record.id,
      courseCode: chosen.record.code,
      courseName: chosen.record.name,
      sks: chosen.record.sks,
      type: chosen.record.type,
      difficulty: chosen.record.difficulty,
      originalGrade: chosen.letter,
      originalPoint: chosen.point,
      targetTuton: tutonVal,
      targetUas: uasVal,
    };

    await updateActiveScenario((s) => ({
      ...s,
      retakeSimulations: [
        ...s.retakeSimulations.filter(
          (r) => r.gradeRecordId !== chosen.record.id
        ),
        item,
      ],
    }));
  };

  const handleDeleteRetakeSim = async (id: string) => {
    await updateActiveScenario((s) => ({
      ...s,
      retakeSimulations: s.retakeSimulations.filter((r) => r.id !== id),
    }));
  };

  const uasSimResult = useMemo(
    () =>
      computeCourseGrade(
        uasSimTuton,
        uasSimScore,
        3,
        uasSimType,
        uasSimDiff,
        refConfig
      ),
    [uasSimTuton, uasSimScore, uasSimType, uasSimDiff, refConfig]
  );

  const minUasForTarget = useMemo(
    () =>
      calculateMinRequiredUas(
        uasSimTuton,
        uasSimTargetGrade,
        uasSimType,
        uasSimDiff,
        refConfig
      ),
    [uasSimTuton, uasSimTargetGrade, uasSimType, uasSimDiff, refConfig]
  );

  const targetGpaPlan = useMemo(() => {
    const tIpk = parseFloat(targetIpkInput.replace(',', '.'));
    const remSks = parseFloat(remainingSksInput);
    return calculateTargetGpaPlan(
      actualSummary.totalMutu,
      actualSummary.totalSks,
      Number.isFinite(remSks) ? remSks : 0,
      Number.isFinite(tIpk) ? tIpk : 0
    );
  }, [
    targetIpkInput,
    remainingSksInput,
    actualSummary.totalMutu,
    actualSummary.totalSks,
  ]);

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-ut-bold text-xl text-[#0F3D8C] dark:text-[#7EB0FF] flex items-center gap-2">
            <FlaskConical className="w-5 h-5 text-[#0F3D8C] dark:text-[#7EB0FF]" />
            <span>Simulasi Akademik</span>
          </h2>
          <p className="font-ut-light text-sm text-[#4B5565] dark:text-[#9CA3AF] mt-1">
            Seluruh skenario simulasi, proyeksi semester mendatang, dan simulasi
            perbaikan nilai terpisah sepenuhnya dari catatan akademik aktual.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-4 py-2 rounded-md bg-[#EEF3FA] dark:bg-[#11192A] border border-[#C5D4EC] dark:border-[#253B63]">
            <span className="block text-[11px] text-[#0F3D8C] dark:text-[#7EB0FF]">
              IPK Aktual ({actualSummary.totalSks} SKS)
            </span>
            <span className="text-lg font-ut-bold font-tabular text-[#0F3D8C] dark:text-[#7EB0FF]">
              {formatGpa(actualSummary.ipk)}
            </span>
          </div>
          {activeMetrics && (
            <div className="px-4 py-2 rounded-md bg-[#FFF9DB] dark:bg-[#1E1906] border border-[#E8BD00] dark:border-[#5C4900]">
              <span className="block text-[11px] text-[#7A5C00] dark:text-[#FFD100]">
                Proyeksi Skenario ({activeMetrics.projectedSks} SKS)
              </span>
              <span className="text-lg font-ut-bold font-tabular text-[#111827] dark:text-white">
                {formatGpa(activeMetrics.projectedIpk)}{' '}
                <span className="text-xs font-ut-regular text-[#7A5C00] dark:text-[#FFD100]">
                  ({activeMetrics.deltaIpk >= 0 ? '+' : ''}
                  {formatGpa(activeMetrics.deltaIpk)})
                </span>
              </span>
            </div>
          )}
        </div>
      </section>

      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB]">
              Skenario Aktif:
            </span>
            <select
              aria-label="Pilih skenario simulasi"
              value={activeScenario?.id ?? ''}
              onChange={(e) => setActiveScenarioId(e.target.value)}
              className="px-3 py-1.5 text-sm font-ut-bold text-[#0F3D8C] dark:text-[#FFD100] bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>

            {activeScenario && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Ubah Nama Skenario"
                  onClick={() => {
                    setRenamingId(activeScenario.id);
                    setRenameText(activeScenario.name);
                  }}
                  className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] dark:hover:text-[#7EB0FF] hover:bg-[#F5F6F8] dark:hover:bg-[#141417] rounded cursor-pointer"
                >
                  <Edit3 className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Duplikasi Skenario"
                  onClick={() => handleDuplicateScenario(activeScenario)}
                  className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] dark:hover:text-[#7EB0FF] hover:bg-[#F5F6F8] dark:hover:bg-[#141417] rounded cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                </button>
                {scenarios.length > 1 && (
                  <button
                    type="button"
                    title="Hapus Skenario"
                    onClick={() => handleDeleteScenario(activeScenario.id)}
                    className="p-1.5 text-[#4B5565] dark:text-[#D1D5DB] hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            )}
          </div>

          <form
            onSubmit={handleCreateScenario}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={newScenarioName}
              onChange={(e) => setNewScenarioName(e.target.value)}
              placeholder="Nama skenario baru..."
              className="px-3 py-1.5 text-xs bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C]"
            />
            <button
              type="submit"
              className="px-3 py-1.5 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer flex items-center gap-1 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5 text-[#FFD100]" />
              <span>Buat Skenario</span>
            </button>
          </form>
        </div>

        {renamingId && (
          <div className="flex items-center gap-2 pt-2 border-t border-[#E6E8EC] dark:border-[#242428]">
            <input
              type="text"
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md w-64"
            />
            <button
              type="button"
              onClick={() => handleRenameScenario(renamingId)}
              className="px-3 py-1.5 text-xs font-ut-bold bg-[#0F3D8C] text-white rounded-md cursor-pointer"
            >
              Simpan Nama
            </button>
            <button
              type="button"
              onClick={() => setRenamingId(null)}
              className="px-3 py-1.5 text-xs bg-[#E6E8EC] dark:bg-[#242428] text-[#374151] dark:text-[#E5E7EB] rounded-md cursor-pointer"
            >
              Batal
            </button>
          </div>
        )}
      </section>

      <div className="flex flex-wrap items-center gap-1.5 bg-[#E6E8EC] dark:bg-[#141417] p-1 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSimSection('future')}
          className={`px-3.5 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            simSection === 'future'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          A. Semester Mendatang
        </button>
        <button
          type="button"
          onClick={() => setSimSection('uas')}
          className={`px-3.5 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            simSection === 'uas'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          B. Simulasi Skor UAS
        </button>
        <button
          type="button"
          onClick={() => setSimSection('retake')}
          className={`px-3.5 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            simSection === 'retake'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          C. Simulasi Mengulang
        </button>
        <button
          type="button"
          onClick={() => setSimSection('target')}
          className={`px-3.5 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            simSection === 'target'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          D. Kalkulator Target IPK
        </button>
        <button
          type="button"
          onClick={() => setSimSection('compare')}
          className={`px-3.5 py-2 text-xs font-ut-bold rounded-md transition-colors cursor-pointer ${
            simSection === 'compare'
              ? 'bg-white dark:bg-[#0B0B0C] text-[#0F3D8C] dark:text-[#FFD100] shadow-xs'
              : 'text-[#4B5565] dark:text-[#9CA3AF] hover:text-[#111827] dark:hover:text-white'
          }`}
        >
          E. Bandingkan Skenario
        </button>
      </div>

      {/* SECTION A: FUTURE SEMESTER SIMULATION */}
      {simSection === 'future' && activeScenario && (
        <section className="space-y-6">
          <form
            onSubmit={handleAddFutureCourse}
            className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-4"
          >
            <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
              Tambah Mata Kuliah Hipotetis — {activeScenario.name}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Semester Proyeksi
                </label>
                <div className="flex items-center gap-1.5">
                  <select
                    value={fcSemester}
                    onChange={(e) => setFcSemester(Number(e.target.value))}
                    className="flex-1 px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  >
                    {simSemesterOptions.map((s) => (
                      <option key={s} value={s}>
                        Semester {s}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      const next =
                        simSemesterOptions[simSemesterOptions.length - 1] + 1;
                      setCustomMaxSimSem(next);
                      setFcSemester(next);
                    }}
                    className="px-2 py-2 text-xs font-ut-bold bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] border border-[#C5D4EC] dark:border-[#253B63] rounded-md cursor-pointer"
                  >
                    +
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Kode MK
                </label>
                <input
                  type="text"
                  value={fcCode}
                  onChange={(e) => setFcCode(e.target.value)}
                  placeholder="MSIM4301"
                  className="w-full px-3 py-2 text-sm font-data-mono uppercase bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Nama Mata Kuliah Hipotetis
                </label>
                <input
                  type="text"
                  value={fcName}
                  onChange={(e) => setFcName(e.target.value)}
                  placeholder="Contoh: Arsitektur Enterprise"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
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
                  value={fcSks}
                  onChange={(e) => setFcSks(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Jenis
                </label>
                <select
                  value={fcType}
                  onChange={(e) => setFcType(e.target.value as CourseType)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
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
                  Kesulitan
                </label>
                <select
                  value={fcDifficulty}
                  onChange={(e) =>
                    setFcDifficulty(e.target.value as Difficulty)
                  }
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                >
                  <option value="easy">Mudah</option>
                  <option value="medium">Sedang</option>
                  <option value="hard">Sulit</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                    Tuton
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={fcTuton}
                    onChange={(e) => setFcTuton(e.target.value)}
                    className="w-full px-2.5 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                    {fcType === 'no-uas' ? 'UAS (Tanpa UAS)' : 'UAS'}
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    disabled={fcType === 'no-uas'}
                    value={fcType === 'no-uas' ? '' : fcUas}
                    onChange={(e) => setFcUas(e.target.value)}
                    placeholder={fcType === 'no-uas' ? '—' : '75'}
                    className="w-full px-2.5 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] disabled:bg-[#F3F4F6] dark:disabled:bg-[#18181D] disabled:text-[#687385] disabled:cursor-not-allowed text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required={fcType !== 'no-uas'}
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4 text-[#FFD100]" />
                <span>Tambah ke Simulasi</span>
              </button>
            </div>
          </form>

          {activeMetrics && activeMetrics.semesterProjections.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {activeMetrics.semesterProjections.map((sp) => (
                <div
                  key={sp.semester}
                  className="bg-[#FFF9DB] dark:bg-[#1E1906] border border-[#E8BD00] dark:border-[#5C4900] rounded-lg p-4"
                >
                  <p className="text-xs font-ut-bold text-[#7A5C00] dark:text-[#FFD100]">
                    Simulasi Semester {sp.semester}
                  </p>
                  <p className="mt-1 text-xl font-ut-bold font-tabular text-[#111827] dark:text-white">
                    IPS {formatGpa(sp.ips)}
                  </p>
                  <p className="text-xs text-[#5A6577] dark:text-[#D1D5DB] font-tabular">
                    {sp.count} MK · {sp.sks} SKS · Mutu {formatGpa(sp.mutu)}
                  </p>
                </div>
              ))}
            </div>
          )}

          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
              <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                Daftar Mata Kuliah Simulasi (
                {activeScenario.futureCourses.length})
              </h3>
            </div>
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
                  <tr>
                    <th className="py-3 px-3">Smt</th>
                    <th className="py-3 px-3">Kode</th>
                    <th className="py-3 px-3">Nama MK</th>
                    <th className="py-3 px-3 text-center">SKS</th>
                    <th className="py-3 px-3">Jenis / Kesulitan</th>
                    <th className="py-3 px-3 text-right">Tuton</th>
                    <th className="py-3 px-3 text-right">UAS</th>
                    <th className="py-3 px-3 text-right">NA</th>
                    <th className="py-3 px-3 text-center">Huruf</th>
                    <th className="py-3 px-3 text-right">Mutu</th>
                    <th className="py-3 px-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
                  {activeScenario.futureCourses.length === 0 ? (
                    <tr>
                      <td
                        colSpan={11}
                        className="py-8 px-4 text-center text-sm text-[#687385] dark:text-[#9CA3AF]"
                      >
                        Belum ada mata kuliah hipotetis pada skenario ini.
                      </td>
                    </tr>
                  ) : (
                    activeScenario.futureCourses
                      .slice()
                      .sort(
                        (a, b) =>
                          a.code.localeCompare(b.code) ||
                          a.semester - b.semester
                      )
                      .map((fc) => {
                        const res = computeCourseGrade(
                          fc.tuton,
                          fc.uas,
                          fc.sks,
                          fc.type,
                          fc.difficulty,
                          refConfig
                        );
                        return (
                          <tr
                            key={fc.id}
                            className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036] transition-colors"
                          >
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <span className="inline-block px-2 py-0.5 rounded-sm bg-[#EEF3FA] dark:bg-[#13223E] text-xs font-tabular font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                                Smt {fc.semester}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 font-data-mono text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100]">
                              {fc.code}
                            </td>
                            <td className="py-2.5 px-3 text-[#111827] dark:text-white">
                              {fc.name}
                            </td>
                            <td className="py-2.5 px-3 text-center font-tabular font-ut-bold">
                              {fc.sks}
                            </td>
                            <td className="py-2.5 px-3 text-xs whitespace-nowrap">
                              <span className={getCourseTypeTextClass(fc.type)}>
                                {getCourseTypeLabel(fc.type)}
                              </span>{' '}
                              <span className="text-[#9CA3AF]">·</span>{' '}
                              <span
                                className={getDifficultyTextClass(
                                  fc.difficulty
                                )}
                              >
                                {getDifficultyLabel(fc.difficulty)}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-data-mono text-xs">
                              {fc.tuton ?? '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-data-mono text-xs">
                              {fc.uas ?? '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right font-data-mono text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                              {res.na !== null ? formatScore(res.na) : '-'}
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
                            <td className="py-2.5 px-3 text-right font-data-mono text-xs font-ut-bold bg-[#FFFDF2] dark:bg-[#191506] text-[#7A5C00] dark:text-[#FFD100]">
                              {res.mutu !== null ? formatGpa(res.mutu) : '-'}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDeleteFutureCourse(fc.id)}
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

      {/* SECTION B: WHAT-IF UAS SCORE SIMULATION */}
      {simSection === 'uas' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-5">
            <div className="flex items-center gap-2 border-b border-[#E6E8EC] dark:border-[#242428] pb-3">
              <Sliders className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
              <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
                Eksperimen Skor UAS (&ldquo;What-If UAS&rdquo;)
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Jenis Mata Kuliah
                </label>
                <select
                  value={uasSimType}
                  onChange={(e) => setUasSimType(e.target.value as CourseType)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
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
                  Kesulitan
                </label>
                <select
                  value={uasSimDiff}
                  onChange={(e) => setUasSimDiff(e.target.value as Difficulty)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                >
                  <option value="easy">Mudah</option>
                  <option value="medium">Sedang</option>
                  <option value="hard">Sulit</option>
                </select>
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                <span>Nilai Tuton</span>
                <span className="font-data-mono text-[#0F3D8C] dark:text-[#FFD100]">
                  {uasSimTuton}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="0.5"
                value={uasSimTuton}
                onChange={(e) => setUasSimTuton(parseFloat(e.target.value))}
                className="w-full accent-[#0F3D8C] dark:accent-[#FFD100]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                <span>Simulasi Skor UAS</span>
                <span className="font-data-mono text-[#0F3D8C] dark:text-[#FFD100]">
                  {uasSimScore}
                </span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                step="0.5"
                value={uasSimScore}
                onChange={(e) => setUasSimScore(parseFloat(e.target.value))}
                className="w-full accent-[#0F3D8C] dark:accent-[#FFD100]"
              />
              <div className="mt-2.5 flex flex-wrap gap-2">
                {[50, 60, 70, 80, 90].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setUasSimScore(preset)}
                    className={`px-3 py-1 text-xs font-data-mono rounded border cursor-pointer ${
                      uasSimScore === preset
                        ? 'bg-[#0F3D8C] text-white border-[#0F3D8C]'
                        : 'bg-[#F5F6F8] dark:bg-[#141417] text-[#374151] dark:text-[#D1D5DB] border-[#D6DAE2] dark:border-[#2C2C32]'
                    }`}
                  >
                    UAS = {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[#E6E8EC] dark:border-[#242428]">
              <div className="p-3 bg-[#F5F6F8] dark:bg-[#141417] rounded-md">
                <span className="block text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                  NA
                </span>
                <span className="text-lg font-ut-bold font-data-mono text-[#111827] dark:text-white">
                  {formatScore(uasSimResult.na ?? 0)}
                </span>
              </div>
              <div className="p-3 bg-[#EEF3FA] dark:bg-[#11192A] rounded-md">
                <span className="block text-xs text-[#0F3D8C] dark:text-[#7EB0FF]">
                  Huruf
                </span>
                <span className="text-lg font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                  {uasSimResult.letter}
                </span>
              </div>
              <div className="p-3 bg-[#FFF9DB] dark:bg-[#1E1906] rounded-md">
                <span className="block text-xs text-[#7A5C00] dark:text-[#FFD100]">
                  Bobot
                </span>
                <span className="text-lg font-ut-bold font-data-mono text-[#111827] dark:text-white">
                  {formatGpa(uasSimResult.point ?? 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-5">
            <div className="flex items-center gap-2 border-b border-[#E6E8EC] dark:border-[#242428] pb-3">
              <Target className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
              <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
                Skor UAS Minimum untuk Target Nilai Huruf
              </h3>
            </div>

            <div>
              <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                Target Nilai Huruf
              </label>
              <select
                value={uasSimTargetGrade}
                onChange={(e) =>
                  setUasSimTargetGrade(e.target.value as LetterGrade)
                }
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
              >
                {LETTER_GRADE_ORDER.filter((l) => l !== 'E').map((l) => (
                  <option key={l} value={l}>
                    Target Nilai {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="p-4 rounded-md bg-[#EEF3FA] dark:bg-[#11192A] border border-[#C5D4EC] dark:border-[#253B63] space-y-2">
              <p className="text-xs text-[#4B5565] dark:text-[#D1D5DB]">
                Dengan Tuton ={' '}
                <strong className="font-data-mono">{uasSimTuton}</strong>,{' '}
                {getCourseTypeLabel(uasSimType)}, kesulitan{' '}
                {getDifficultyLabel(uasSimDiff)} (ambang minimal{' '}
                {minUasForTarget.targetMinScore}):
              </p>
              {minUasForTarget.alreadyMet ? (
                <p className="text-base font-ut-bold text-emerald-700 dark:text-emerald-400">
                  Target sudah tercapai bahkan dengan skor UAS 0.00.
                </p>
              ) : minUasForTarget.achievable ? (
                <p className="text-lg font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] font-tabular">
                  Skor UAS Minimum:{' '}
                  <span className="font-data-mono">
                    {formatScore(minUasForTarget.requiredUas)}
                  </span>
                </p>
              ) : (
                <p className="text-sm font-ut-bold text-red-700 dark:text-red-400">
                  Secara matematis tidak tercapai (membutuhkan UAS{' '}
                  {formatScore(minUasForTarget.requiredUas)} &gt; 100.00).
                </p>
              )}
            </div>

            <div className="border border-[#D6DAE2] dark:border-[#242428] rounded-md overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] border-b-2 border-[#FFD100] text-white">
                  <tr>
                    <th className="py-2.5 px-3 text-left">Target Huruf</th>
                    <th className="py-2.5 px-3 text-right">Batas NA</th>
                    <th className="py-2.5 px-3 text-right">
                      UAS Min. Dibutuhkan
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
                  {LETTER_GRADE_ORDER.filter((l) => l !== 'E').map((l) => {
                    const calc = calculateMinRequiredUas(
                      uasSimTuton,
                      l,
                      uasSimType,
                      uasSimDiff,
                      refConfig
                    );
                    return (
                      <tr
                        key={l}
                        className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036]"
                      >
                        <td className="py-2 px-3">
                          <span
                            className={`inline-block min-w-[2rem] text-center px-2 py-0.5 rounded-sm font-ut-bold ${getLetterGradeBadgeClass(
                              l
                            )}`}
                          >
                            {l}
                          </span>
                        </td>
                        <td className="py-2 px-3 text-right font-data-mono text-[#374151] dark:text-[#D1D5DB]">
                          {calc.targetMinScore}
                        </td>
                        <td
                          className={`py-2 px-3 text-right font-data-mono font-ut-bold ${
                            calc.alreadyMet
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : calc.achievable
                              ? 'text-[#0F3D8C] dark:text-[#FFD100]'
                              : 'text-red-700 dark:text-red-400'
                          }`}
                        >
                          {calc.alreadyMet
                            ? '0.00'
                            : calc.achievable
                            ? formatScore(calc.requiredUas)
                            : `Tidak tercapai (${formatScore(calc.requiredUas)})`}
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

      {/* SECTION C: COURSE RETAKE SIMULATION */}
      {simSection === 'retake' && activeScenario && (
        <section className="space-y-6">
          <form
            onSubmit={handleAddRetakeSim}
            className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-4"
          >
            <div>
              <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
                Simulasi Perbaikan Nilai Mata Kuliah (Tanpa Mengubah Data
                Aktual)
              </h3>
              <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF] mt-0.5">
                Pilih mata kuliah yang sudah dinilai, lalu uji proyeksi kenaikan
                Mutu dan IPK apabila nilai berhasil diperbaiki.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5">
              <div className="sm:col-span-2">
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Pilih Mata Kuliah Aktual
                </label>
                <select
                  value={retakeGradeId}
                  onChange={(e) => setRetakeGradeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                >
                  <option value="">-- Pilih mata kuliah --</option>
                  {completedActualItems.map((it) => (
                    <option key={it.record.id} value={it.record.id}>
                      Smt {it.record.semester} · {it.record.code} —{' '}
                      {it.record.name} (Nilai: {it.letter}, {it.record.sks} SKS)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                  Target Tuton Baru
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={retakeSimTuton}
                  onChange={(e) => setRetakeSimTuton(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF] mb-1">
                  Target UAS Baru
                </label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={retakeSimUas}
                  onChange={(e) => setRetakeSimUas(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={completedActualItems.length === 0}
                className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] disabled:opacity-50 text-white rounded-md cursor-pointer"
              >
                Tambahkan ke Simulasi Mengulang
              </button>
            </div>
          </form>

          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
              <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                Daftar Simulasi Perbaikan (
                {activeScenario.retakeSimulations.length})
              </h3>
            </div>
            <div className="overflow-x-auto clean-scroll">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
                  <tr>
                    <th className="py-3 px-4">Mata Kuliah</th>
                    <th className="py-3 px-4 text-center">SKS</th>
                    <th className="py-3 px-4 text-center">Nilai Awal</th>
                    <th className="py-3 px-4 text-center">Simulasi Baru</th>
                    <th className="py-3 px-4 text-right">Selisih Mutu</th>
                    <th className="py-3 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
                  {activeScenario.retakeSimulations.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-8 px-4 text-center text-sm text-[#687385] dark:text-[#9CA3AF]"
                      >
                        Belum ada simulasi perbaikan mata kuliah pada skenario
                        ini.
                      </td>
                    </tr>
                  ) : (
                    activeScenario.retakeSimulations.map((item) => {
                      const simRes = computeCourseGrade(
                        item.targetTuton,
                        item.targetUas,
                        item.sks,
                        item.type,
                        item.difficulty,
                        refConfig
                      );
                      const newPoint = simRes.point ?? 0;
                      const deltaMutu =
                        (newPoint - item.originalPoint) * item.sks;
                      return (
                        <tr
                          key={item.id}
                          className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036] transition-colors"
                        >
                          <td className="py-2.5 px-4">
                            <div className="font-data-mono text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100]">
                              {item.courseCode}
                            </div>
                            <div className="text-sm text-[#111827] dark:text-white">
                              {item.courseName}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-center font-tabular font-ut-bold">
                            {item.sks}
                          </td>
                          <td className="py-2.5 px-4 text-center font-tabular">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-sm text-xs font-ut-bold ${getLetterGradeBadgeClass(
                                item.originalGrade
                              )}`}
                            >
                              {item.originalGrade}
                            </span>{' '}
                            <span className="text-xs text-[#687385] dark:text-[#9CA3AF]">
                              ({formatGpa(item.originalPoint)})
                            </span>
                          </td>
                          <td className="py-2.5 px-4 text-center font-tabular">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-sm text-xs font-ut-bold ${getLetterGradeBadgeClass(
                                simRes.letter
                              )}`}
                            >
                              {simRes.letter}
                            </span>{' '}
                            <span className="text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100]">
                              ({formatGpa(newPoint)})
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
                              onClick={() => handleDeleteRetakeSim(item.id)}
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

      {/* SECTION D: TARGET GPA CALCULATOR */}
      {simSection === 'target' && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-4">
            <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
              Kalkulator Target IPK Kelulusan
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Target IPK Kelulusan (0.00–4.00)
                </label>
                <input
                  type="number"
                  min="0"
                  max="4"
                  step="0.01"
                  value={targetIpkInput}
                  onChange={(e) => setTargetIpkInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-data-mono bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                />
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {['3.20', '3.30', '3.40', '3.50'].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setTargetIpkInput(preset)}
                      className={`px-2.5 py-1 text-xs font-data-mono rounded border cursor-pointer ${
                        targetIpkInput === preset
                          ? 'bg-[#0F3D8C] text-white border-[#0F3D8C]'
                          : 'bg-[#F5F6F8] dark:bg-[#141417] text-[#374151] dark:text-[#D1D5DB] border-[#D6DAE2] dark:border-[#2C2C32]'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Sisa SKS yang Akan Ditempuh
                </label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={remainingSksInput}
                  onChange={(e) => setRemainingSksInput(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                />
                <p className="mt-1.5 text-xs text-[#687385] dark:text-[#9CA3AF] font-tabular">
                  Aktual saat ini: {actualSummary.totalSks} SKS (IPK{' '}
                  {formatGpa(actualSummary.ipk)})
                </p>
              </div>
            </div>
          </div>

          <div
            className={`border rounded-lg p-5 space-y-3 ${
              targetGpaPlan.achievable
                ? 'bg-[#EEF3FA] dark:bg-[#11192A] border-[#C5D4EC] dark:border-[#253B63]'
                : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900'
            }`}
          >
            <div className="flex items-center gap-2">
              {targetGpaPlan.achievable ? (
                <CheckCircle2 className="w-5 h-5 text-[#0F3D8C] dark:text-[#7EB0FF]" />
              ) : (
                <XCircle className="w-5 h-5 text-red-700 dark:text-red-400" />
              )}
              <h3 className="font-ut-bold text-base text-[#111827] dark:text-white">
                {targetGpaPlan.achievable
                  ? 'Target Matematis Dapat Dicapai'
                  : 'Target Tidak Dapat Dicapai Secara Matematis'}
              </h3>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-md p-3">
                <span className="block text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                  Rata-rata Bobot Dibutuhkan
                </span>
                <span className="text-xl font-ut-bold font-data-mono text-[#0F3D8C] dark:text-[#FFD100]">
                  {formatGpa(targetGpaPlan.requiredAvgPoint)}
                </span>
              </div>
              <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-md p-3">
                <span className="block text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                  Total SKS Akhir
                </span>
                <span className="text-xl font-ut-bold font-tabular text-[#111827] dark:text-white">
                  {targetGpaPlan.totalProjectedSks} SKS
                </span>
              </div>
            </div>

            <p className="text-xs text-[#4B5565] dark:text-[#D1D5DB] font-tabular">
              Untuk mencapai IPK <strong>{targetIpkInput}</strong> pada total{' '}
              {targetGpaPlan.totalProjectedSks} SKS, Anda memerlukan tambahan{' '}
              <strong>{formatGpa(targetGpaPlan.neededMutu)}</strong> mutu di
              sisa SKS (maksimum bobot per SKS adalah 4.00).
            </p>
          </div>
        </section>
      )}

      {/* SECTION E: COMPARE SCENARIOS */}
      {simSection === 'compare' && (
        <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
            <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
              Perbandingan Antar Skenario Simulasi vs Aktual
            </h3>
          </div>
          <div className="overflow-x-auto clean-scroll">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
                <tr>
                  <th className="py-3 px-4">Nama Skenario</th>
                  <th className="py-3 px-4 text-right">MK Mendatang</th>
                  <th className="py-3 px-4 text-right">Simulasi Mengulang</th>
                  <th className="py-3 px-4 text-right">Total SKS Proyeksi</th>
                  <th className="py-3 px-4 text-right">IPK Aktual</th>
                  <th className="py-3 px-4 text-right">Proyeksi IPK</th>
                  <th className="py-3 px-4 text-right">Selisih</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
                {scenarios.map((scn) => {
                  const m = computeScenarioMetrics(scn);
                  const isActive = scn.id === activeScenario?.id;
                  return (
                    <tr
                      key={scn.id}
                      onClick={() => setActiveScenarioId(scn.id)}
                      className={`cursor-pointer transition-colors ${
                        isActive
                          ? 'bg-[#FFF9DB]/70 dark:bg-[#1E1906]/70'
                          : 'odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116]'
                      } hover:bg-[#EAF1FF] dark:hover:bg-[#152036]`}
                    >
                      <td className="py-2.5 px-4 font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                        {scn.name}
                      </td>
                      <td className="py-2.5 px-4 text-right font-tabular">
                        {scn.futureCourses.length} MK ({m.totalFutureSks} SKS)
                      </td>
                      <td className="py-2.5 px-4 text-right font-tabular">
                        {scn.retakeSimulations.length} MK
                      </td>
                      <td className="py-2.5 px-4 text-right font-tabular font-ut-bold">
                        {m.projectedSks} SKS
                      </td>
                      <td className="py-2.5 px-4 text-right font-data-mono text-[#5A6577] dark:text-[#9CA3AF]">
                        {formatGpa(actualSummary.ipk)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-data-mono font-ut-bold bg-[#EEF3FA]/60 dark:bg-[#101C36] text-[#0F3D8C] dark:text-[#7EB0FF]">
                        {formatGpa(m.projectedIpk)}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-data-mono font-ut-bold ${getDeltaTextClass(
                          m.deltaIpk
                        )}`}
                      >
                        {m.deltaIpk >= 0 ? '+' : ''}
                        {formatGpa(m.deltaIpk)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
