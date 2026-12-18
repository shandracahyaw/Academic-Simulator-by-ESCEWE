import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  Download,
  FileText,
  FlaskConical,
  HardDriveDownload,
  TrendingUp,
} from 'lucide-react';
import {
  ActiveTab,
  AppSettings,
  Course,
  GradeRecord,
  ReferenceConfig,
  SimulationScenario,
  StudentProfile,
} from '../types/academic';
import {
  computeAcademicSummary,
  computeCourseGrade,
  convertLetterToPoint,
  formatGpa,
} from '../utils/academicEngine';
import { AppTheme } from '../utils/theme';

interface DashboardViewProps {
  profile: StudentProfile | null;
  courses: Course[];
  grades: GradeRecord[];
  scenarios: SimulationScenario[];
  refConfig: ReferenceConfig;
  appSettings: AppSettings;
  theme: AppTheme;
  onNavigate: (tab: ActiveTab) => void;
  onExportBackup: () => void;
  onDownloadTranskrip: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  courses,
  grades,
  scenarios,
  refConfig,
  appSettings,
  theme,
  onNavigate,
  onExportBackup,
  onDownloadTranskrip,
}) => {
  const isAmoled = theme === 'amoled';

  const actualSummary = useMemo(
    () => computeAcademicSummary(grades, [], 'original-only', refConfig),
    [grades, refConfig]
  );

  const [hoveredSem, setHoveredSem] = useState<number | null>(null);
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>(
    scenarios[0]?.id ?? ''
  );

  const activeScenario = useMemo(
    () =>
      scenarios.find((s) => s.id === selectedScenarioId) ?? scenarios[0] ?? null,
    [scenarios, selectedScenarioId]
  );

  const scenarioProjection = useMemo(() => {
    if (!activeScenario) return null;
    const hasChanges =
      activeScenario.futureCourses.length > 0 ||
      activeScenario.retakeSimulations.length > 0;
    if (!hasChanges) return null;

    let projectedMutu = actualSummary.totalMutu;
    let projectedSks = actualSummary.totalSks;

    for (const retakeSim of activeScenario.retakeSimulations) {
      const res = computeCourseGrade(
        retakeSim.targetTuton,
        retakeSim.targetUas,
        retakeSim.sks,
        retakeSim.type,
        retakeSim.difficulty,
        refConfig
      );
      if (res.isComplete && res.point !== null) {
        const oldMutu = retakeSim.sks * retakeSim.originalPoint;
        const newMutu = retakeSim.sks * res.point;
        projectedMutu += newMutu - oldMutu;
      }
    }

    let futureSks = 0;
    let futureMutu = 0;
    for (const fc of activeScenario.futureCourses) {
      const res = computeCourseGrade(
        fc.tuton,
        fc.uas,
        fc.sks,
        fc.type,
        fc.difficulty,
        refConfig
      );
      if (res.isComplete && res.mutu !== null) {
        futureSks += fc.sks;
        futureMutu += res.mutu;
      }
    }

    projectedSks += futureSks;
    projectedMutu += futureMutu;

    const projectedIpk = projectedSks > 0 ? projectedMutu / projectedSks : 0;
    const futureIps = futureSks > 0 ? futureMutu / futureSks : 0;

    return {
      scenarioName: activeScenario.name,
      projectedIpk,
      projectedSks,
      futureSks,
      futureIps,
      deltaIpk: projectedIpk - actualSummary.ipk,
    };
  }, [activeScenario, actualSummary, refConfig]);

  const targetTotalSks =
    appSettings.targetTotalSks > 0 ? appSettings.targetTotalSks : 144;
  const progressPct = Math.min(
    100,
    (actualSummary.totalSks / targetTotalSks) * 100
  );

  const highestCourseSemester = useMemo(() => {
    const allSems = [
      ...courses.map((c) => c.semester),
      ...grades.map((g) => g.semester),
    ];
    return allSems.length > 0 ? Math.max(...allSems) : 1;
  }, [courses, grades]);

  const chartData = useMemo(() => {
    const maxSem = Math.max(
      8,
      actualSummary.semesters.length > 0
        ? actualSummary.semesters[actualSummary.semesters.length - 1].semester
        : 8
    );
    const bySem = new Map(actualSummary.semesters.map((s) => [s.semester, s]));
    const points = [];
    for (let s = 1; s <= maxSem; s++) {
      const found = bySem.get(s);
      points.push({
        semester: s,
        ips: found ? found.ips : null,
        ipk: found ? found.ipk : null,
        sks: found ? found.totalSks : 0,
        cumSks: found ? found.cumulativeSks : 0,
      });
    }
    return points;
  }, [actualSummary.semesters]);

  const activePoint =
    hoveredSem !== null
      ? chartData.find((d) => d.semester === hoveredSem) ?? null
      : null;

  const svgW = 720;
  const svgH = 270;
  const padLeft = 44;
  const padRight = 24;
  const padTop = 24;
  const padBottom = 38;
  const plotW = svgW - padLeft - padRight;
  const plotH = svgH - padTop - padBottom;

  const xPos = (index: number, count: number) =>
    padLeft + ((index + 0.5) / count) * plotW;
  const yPos = (gpa: number) =>
    padTop + (1 - Math.min(4, Math.max(0, gpa)) / 4) * plotH;

  const ipkPolyline = chartData
    .map((d, idx) =>
      d.ipk !== null ? `${xPos(idx, chartData.length)},${yPos(d.ipk)}` : null
    )
    .filter(Boolean)
    .join(' ');

  const ipsPolyline = chartData
    .map((d, idx) =>
      d.ips !== null ? `${xPos(idx, chartData.length)},${yPos(d.ips)}` : null
    )
    .filter(Boolean)
    .join(' ');

  void convertLetterToPoint;

  // Chart colors tuned for crisp contrast on both White card and AMOLED dark card
  const gridStroke = isAmoled ? '#242428' : '#E6E8EC';
  const axisText = isAmoled ? '#9CA3AF' : '#687385';
  const xLabelText = isAmoled ? '#D1D5DB' : '#4B5565';
  const ipkColor = isAmoled ? '#60A5FA' : '#0F3D8C';
  const ipsTextColor = isAmoled ? '#FFD100' : '#7A5C00';
  const nodeFill = isAmoled ? '#0B0B0C' : '#FFFFFF';

  return (
    <div className="space-y-6">
      {/* Student Academic Header Strip */}
      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h2 className="font-ut-bold text-xl text-[#0F3D8C] dark:text-[#7EB0FF]">
            Ringkasan Akademik Mahasiswa
          </h2>
          {profile ? (
            <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#4B5565] dark:text-[#D1D5DB]">
              <span className="font-ut-bold text-[#111827] dark:text-white">
                {profile.nama}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-data-mono text-[#0F3D8C] dark:text-[#FFD100]">
                NIM {profile.nim}
              </span>
              <span aria-hidden="true">·</span>
              <span>{profile.prodi}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.fakultas}</span>
              <span aria-hidden="true">·</span>
              <span>{profile.utDaerah}</span>
            </div>
          ) : (
            <p className="text-sm text-[#687385] dark:text-[#9CA3AF] mt-1">
              Pantau pencapaian IPS, IPK aktual, progres SKS, dan simulasi studi.
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('input-nilai')}
            className="px-4 py-2 text-sm font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
          >
            <Calculator className="w-4 h-4 text-[#FFD100]" />
            <span>Input Nilai</span>
          </button>
          <button
            type="button"
            onClick={onDownloadTranskrip}
            className="px-4 py-2 text-sm font-ut-bold bg-[#FFD100] hover:bg-[#E8BD00] text-[#0A2960] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Transkrip PDF</span>
          </button>
        </div>
      </section>

      {/* 6 KPI Summary Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
          <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
            IPK Aktual
          </p>
          <p className="mt-1.5 text-2xl font-ut-bold font-tabular text-[#0F3D8C] dark:text-[#7EB0FF]">
            {formatGpa(actualSummary.ipk)}
          </p>
          <p className="mt-1 text-xs text-[#687385] dark:text-[#9CA3AF] font-tabular">
            Skala 4.00
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
          <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
            IPS Terakhir
          </p>
          <p className="mt-1.5 text-2xl font-ut-bold font-tabular text-[#111827] dark:text-white">
            {formatGpa(actualSummary.latestIps)}
          </p>
          <p className="mt-1 text-xs text-[#7A5C00] dark:text-[#FFD100] font-tabular">
            {actualSummary.semesters.length > 0
              ? `Semester ${actualSummary.currentSemester}`
              : 'Belum ada nilai'}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
          <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
            Total SKS Lulus
          </p>
          <p className="mt-1.5 text-2xl font-ut-bold font-tabular text-[#111827] dark:text-white">
            {actualSummary.totalSks}
          </p>
          <p className="mt-1 text-xs text-[#687385] dark:text-[#9CA3AF] font-tabular">
            Target {targetTotalSks} SKS
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
          <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
            MK Selesai
          </p>
          <p className="mt-1.5 text-2xl font-ut-bold font-tabular text-[#111827] dark:text-white">
            {actualSummary.completedCourseCount}
          </p>
          <p className="mt-1 text-xs text-[#687385] dark:text-[#9CA3AF] font-tabular">
            dari {courses.length} terdaftar
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
          <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
            Semester Saat Ini
          </p>
          <p className="mt-1.5 text-2xl font-ut-bold font-tabular text-[#0F3D8C] dark:text-[#7EB0FF]">
            {highestCourseSemester}
          </p>
          <p className="mt-1 text-xs text-[#687385] dark:text-[#9CA3AF]">
            Semester Berjalan
          </p>
        </div>

        <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-4">
          <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
            Progres Studi
          </p>
          <p className="mt-1.5 text-2xl font-ut-bold font-tabular text-[#111827] dark:text-white">
            {progressPct.toFixed(1)}%
          </p>
          <div className="mt-2 h-2 w-full bg-[#E6E8EC] dark:bg-[#242428] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#0F3D8C] dark:bg-[#FFD100] transition-all duration-200"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main Analytics Row: IPS vs IPK Comparison Chart + Quick Access */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
        {/* IPS vs IPK Comparison Chart */}
        <div className="lg:col-span-2 bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-[#E6E8EC] dark:border-[#242428]">
            <div>
              <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF] flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
                <span>Grafik Perbandingan IPS &amp; IPK Tiap Semester</span>
              </h3>
              <p className="font-ut-light text-xs text-[#5A6577] dark:text-[#9CA3AF] mt-0.5">
                Perbandingan capaian Indeks Prestasi Semester (IPS) dan Indeks
                Prestasi Kumulatif (IPK) aktual.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs shrink-0">
              <span className="inline-flex items-center gap-1.5 text-[#0F3D8C] dark:text-[#7EB0FF] font-ut-bold">
                <span className="w-3 h-1 bg-[#0F3D8C] dark:bg-[#60A5FA] inline-block rounded-full" />
                IPK Kumulatif
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#7A5C00] dark:text-[#FFD100] font-ut-bold">
                <span className="w-3 h-3 bg-[#FFD100] border border-[#C9A300] inline-block rounded-sm" />
                IPS Semester
              </span>
            </div>
          </div>

          {actualSummary.semesters.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-12 text-center">
              <p className="text-sm font-ut-bold text-[#374151] dark:text-[#E5E7EB]">
                Belum ada data nilai aktual untuk ditampilkan di grafik.
              </p>
              <p className="text-xs text-[#687385] dark:text-[#9CA3AF] mt-1 max-w-md">
                Masukkan nilai Tuton dan UAS pada menu Input Nilai untuk melihat
                perbandingan grafik IPS dan IPK tiap semester.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('input-nilai')}
                className="mt-4 px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] text-white rounded-md hover:bg-[#0B2E6B] cursor-pointer"
              >
                Input Nilai Pertama
              </button>
            </div>
          ) : (
            <div className="mt-4 flex-1 flex flex-col justify-between">
              <div className="mb-2 min-h-[24px] flex flex-wrap items-center justify-between text-xs text-[#4B5565] dark:text-[#D1D5DB] bg-[#F5F6F8] dark:bg-[#141417] px-3 py-1.5 rounded">
                {activePoint &&
                activePoint.ips !== null &&
                activePoint.ipk !== null ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-tabular">
                    <span className="font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                      Semester {activePoint.semester}
                    </span>
                    <span>
                      IPS:{' '}
                      <strong className="text-[#111827] dark:text-[#FFD100]">
                        {formatGpa(activePoint.ips)}
                      </strong>
                    </span>
                    <span>
                      IPK:{' '}
                      <strong className="text-[#0F3D8C] dark:text-[#7EB0FF]">
                        {formatGpa(activePoint.ipk)}
                      </strong>
                    </span>
                    <span>SKS Semester: {activePoint.sks}</span>
                    <span>SKS Kumulatif: {activePoint.cumSks}</span>
                  </div>
                ) : (
                  <span>
                    Arahkan kursor atau ketuk titik semester pada grafik untuk
                    melihat rincian IPS &amp; IPK.
                  </span>
                )}
              </div>

              <div className="w-full overflow-x-auto clean-scroll">
                <svg
                  viewBox={`0 0 ${svgW} ${svgH}`}
                  className="w-full min-w-[520px] h-auto select-none"
                  role="img"
                  aria-label="Grafik perbandingan IPS dan IPK tiap semester"
                >
                  {[0, 1, 2, 3, 4].map((tick) => {
                    const y = yPos(tick);
                    return (
                      <g key={tick}>
                        <line
                          x1={padLeft}
                          x2={svgW - padRight}
                          y1={y}
                          y2={y}
                          stroke={gridStroke}
                          strokeWidth="1"
                        />
                        <text
                          x={padLeft - 8}
                          y={y + 4}
                          textAnchor="end"
                          fontSize="11"
                          fill={axisText}
                          className="font-data-mono"
                        >
                          {tick.toFixed(1)}
                        </text>
                      </g>
                    );
                  })}

                  {chartData.map((d, idx) => {
                    const cx = xPos(idx, chartData.length);
                    if (d.ips === null) return null;
                    const barW = 24;
                    const barTop = yPos(d.ips);
                    const barHeight = yPos(0) - barTop;
                    const isHovered = hoveredSem === d.semester;
                    return (
                      <g key={`bar-${d.semester}`}>
                        <rect
                          x={cx - barW / 2}
                          y={barTop}
                          width={barW}
                          height={Math.max(2, barHeight)}
                          rx={2}
                          fill={isHovered ? '#F5C400' : '#FFD100'}
                          stroke="#C9A300"
                          strokeWidth="1"
                          opacity={0.92}
                        />
                        <text
                          x={cx}
                          y={barTop - 6}
                          textAnchor="middle"
                          fontSize="10"
                          fontWeight="600"
                          fill={ipsTextColor}
                          className="font-data-mono"
                        >
                          {formatGpa(d.ips)}
                        </text>
                      </g>
                    );
                  })}

                  {ipsPolyline && (
                    <polyline
                      fill="none"
                      stroke={isAmoled ? '#FFD100' : '#B38800'}
                      strokeWidth="1.5"
                      strokeDasharray="4 3"
                      points={ipsPolyline}
                    />
                  )}

                  {ipkPolyline && (
                    <polyline
                      fill="none"
                      stroke={ipkColor}
                      strokeWidth="2.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={ipkPolyline}
                    />
                  )}

                  {chartData.map((d, idx) => {
                    const cx = xPos(idx, chartData.length);
                    const isHovered = hoveredSem === d.semester;
                    return (
                      <g
                        key={`node-${d.semester}`}
                        onMouseEnter={() => setHoveredSem(d.semester)}
                        onMouseLeave={() => setHoveredSem(null)}
                        onClick={() => setHoveredSem(d.semester)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={cx - plotW / chartData.length / 2}
                          y={padTop}
                          width={plotW / chartData.length}
                          height={plotH + 28}
                          fill="transparent"
                        />
                        <text
                          x={cx}
                          y={svgH - 12}
                          textAnchor="middle"
                          fontSize="11"
                          fontWeight={isHovered ? '700' : '500'}
                          fill={isHovered ? ipkColor : xLabelText}
                        >
                          Smt {d.semester}
                        </text>

                        {d.ipk !== null && (
                          <>
                            <circle
                              cx={cx}
                              cy={yPos(d.ipk)}
                              r={isHovered ? 6 : 4.5}
                              fill={nodeFill}
                              stroke={ipkColor}
                              strokeWidth="2.5"
                            />
                            <text
                              x={cx}
                              y={yPos(d.ipk) - 10}
                              textAnchor="middle"
                              fontSize="10.5"
                              fontWeight="700"
                              fill={ipkColor}
                              className="font-data-mono"
                            >
                              {formatGpa(d.ipk)}
                            </text>
                          </>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Quick Access & Actual vs Projected */}
        <div className="space-y-6 flex flex-col">
          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5">
            <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF] mb-3.5">
              Akses Cepat
            </h3>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => onNavigate('mata-kuliah')}
                className="w-full px-3.5 py-2.5 text-left text-sm bg-[#F5F6F8] dark:bg-[#141417] hover:bg-[#EEF3FA] dark:hover:bg-[#1A2233] border border-[#E6E8EC] dark:border-[#242428] hover:border-[#C5D4EC] dark:hover:border-[#3B5998] rounded-md transition-colors flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2.5 font-ut-regular text-[#111827] dark:text-[#F3F4F6]">
                  <BookOpen className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
                  <span>Tambah / Kelola Mata Kuliah</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#687385] dark:text-[#9CA3AF]" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('input-nilai')}
                className="w-full px-3.5 py-2.5 text-left text-sm bg-[#F5F6F8] dark:bg-[#141417] hover:bg-[#EEF3FA] dark:hover:bg-[#1A2233] border border-[#E6E8EC] dark:border-[#242428] hover:border-[#C5D4EC] dark:hover:border-[#3B5998] rounded-md transition-colors flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2.5 font-ut-regular text-[#111827] dark:text-[#F3F4F6]">
                  <Calculator className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
                  <span>Input &amp; Hitung Nilai</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#687385] dark:text-[#9CA3AF]" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('rekap')}
                className="w-full px-3.5 py-2.5 text-left text-sm bg-[#F5F6F8] dark:bg-[#141417] hover:bg-[#EEF3FA] dark:hover:bg-[#1A2233] border border-[#E6E8EC] dark:border-[#242428] hover:border-[#C5D4EC] dark:hover:border-[#3B5998] rounded-md transition-colors flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2.5 font-ut-regular text-[#111827] dark:text-[#F3F4F6]">
                  <FileText className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
                  <span>Lihat Rekap IPS &amp; IPK / KHS</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#687385] dark:text-[#9CA3AF]" />
              </button>

              <button
                type="button"
                onClick={() => onNavigate('simulasi')}
                className="w-full px-3.5 py-2.5 text-left text-sm bg-[#F5F6F8] dark:bg-[#141417] hover:bg-[#EEF3FA] dark:hover:bg-[#1A2233] border border-[#E6E8EC] dark:border-[#242428] hover:border-[#C5D4EC] dark:hover:border-[#3B5998] rounded-md transition-colors flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2.5 font-ut-regular text-[#111827] dark:text-[#F3F4F6]">
                  <FlaskConical className="w-4 h-4 text-[#0F3D8C] dark:text-[#7EB0FF]" />
                  <span>Buka Simulasi Akademik</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#687385] dark:text-[#9CA3AF]" />
              </button>

              <button
                type="button"
                onClick={onExportBackup}
                className="w-full px-3.5 py-2.5 text-left text-sm bg-[#F5F6F8] dark:bg-[#141417] hover:bg-[#FFF9DB] dark:hover:bg-[#231D05] border border-[#E6E8EC] dark:border-[#242428] hover:border-[#FFD100] rounded-md transition-colors flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2.5 font-ut-regular text-[#111827] dark:text-[#F3F4F6]">
                  <HardDriveDownload className="w-4 h-4 text-[#0F3D8C] dark:text-[#FFD100]" />
                  <span>Ekspor Backup JSON</span>
                </span>
                <ArrowRight className="w-4 h-4 text-[#687385] dark:text-[#9CA3AF]" />
              </button>
            </div>
          </div>

          {/* Separated Actual vs Projected Panel */}
          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex-1">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
                Aktual vs Proyeksi Simulasi
              </h3>
            </div>
            {scenarios.length > 1 && (
              <div className="mb-3">
                <label
                  htmlFor="dash-scenario-select"
                  className="block text-xs text-[#5A6577] dark:text-[#9CA3AF] mb-1"
                >
                  Pilih Skenario Simulasi
                </label>
                <select
                  id="dash-scenario-select"
                  value={activeScenario?.id ?? ''}
                  onChange={(e) => setSelectedScenarioId(e.target.value)}
                  className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {scenarioProjection ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-md bg-[#EEF3FA] dark:bg-[#11192A] border border-[#C5D4EC] dark:border-[#253B63]">
                    <p className="text-xs text-[#0F3D8C] dark:text-[#7EB0FF]">
                      IPK Aktual
                    </p>
                    <p className="text-xl font-ut-bold font-tabular text-[#0F3D8C] dark:text-[#7EB0FF] mt-0.5">
                      {formatGpa(actualSummary.ipk)}
                    </p>
                    <p className="text-xs text-[#4B5565] dark:text-[#9CA3AF] font-tabular">
                      {actualSummary.totalSks} SKS
                    </p>
                  </div>
                  <div className="p-3 rounded-md bg-[#FFF9DB] dark:bg-[#1E1906] border border-[#E8BD00] dark:border-[#5C4900]">
                    <p className="text-xs text-[#7A5C00] dark:text-[#FFD100]">
                      Proyeksi Hipotetis
                    </p>
                    <p className="text-xl font-ut-bold font-tabular text-[#111827] dark:text-white mt-0.5">
                      {formatGpa(scenarioProjection.projectedIpk)}
                    </p>
                    <p className="text-xs text-[#7A5C00] dark:text-[#FFD100] font-tabular">
                      {scenarioProjection.projectedSks} SKS (
                      {scenarioProjection.deltaIpk >= 0 ? '+' : ''}
                      {formatGpa(scenarioProjection.deltaIpk)})
                    </p>
                  </div>
                </div>
                <p className="text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
                  Nilai proyeksi berasal dari skenario simulasi terpisah dan
                  tidak mengubah catatan akademik aktual.
                </p>
              </div>
            ) : (
              <div className="text-xs text-[#5A6577] dark:text-[#9CA3AF] space-y-2">
                <p>
                  Belum ada mata kuliah hipotetis atau simulasi perbaikan nilai
                  pada skenario aktif.
                </p>
                <button
                  type="button"
                  onClick={() => onNavigate('simulasi')}
                  className="text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100] hover:underline cursor-pointer"
                >
                  Buat Proyeksi di Simulasi Akademik
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Semester-by-Semester Performance Summary Table */}
      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-[#E6E8EC] dark:border-[#242428] flex items-center justify-between gap-4">
          <div>
            <h3 className="font-ut-bold text-base text-[#0F3D8C] dark:text-[#7EB0FF]">
              Performa Semester ke Semester
            </h3>
            <p className="font-ut-light text-xs text-[#5A6577] dark:text-[#9CA3AF]">
              Ringkasan capaian SKS, Mutu, IPS, dan IPK kumulatif aktual.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rekap')}
            className="text-xs font-ut-bold text-[#0F3D8C] dark:text-[#FFD100] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Kelola Rekap &amp; KHS
          </button>
        </div>
        <div className="overflow-x-auto clean-scroll">
          <table className="w-full text-sm text-left">
            <thead className="bg-[#0F3D8C] dark:bg-[#0D1E40] text-xs font-ut-bold text-white border-b-2 border-[#FFD100]">
              <tr>
                <th className="py-3 px-4">Semester</th>
                <th className="py-3 px-4 text-right">Jumlah MK</th>
                <th className="py-3 px-4 text-right">SKS Semester</th>
                <th className="py-3 px-4 text-right">Mutu Semester</th>
                <th className="py-3 px-4 text-right">IPS</th>
                <th className="py-3 px-4 text-right">SKS Kumulatif</th>
                <th className="py-3 px-4 text-right">IPK Kumulatif</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#202026]">
              {actualSummary.semesters.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="py-8 px-4 text-center text-sm text-[#687385] dark:text-[#9CA3AF]"
                  >
                    Belum ada semester yang memiliki nilai lengkap.
                  </td>
                </tr>
              ) : (
                actualSummary.semesters.map((row) => (
                  <tr
                    key={row.semester}
                    className="odd:bg-white even:bg-[#F7F9FC] dark:odd:bg-[#0B0B0C] dark:even:bg-[#111116] hover:bg-[#EAF1FF] dark:hover:bg-[#152036] transition-colors"
                  >
                    <td className="py-2.5 px-4">
                      <span className="inline-block px-2 py-0.5 rounded-sm bg-[#EEF3FA] dark:bg-[#13223E] text-xs font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                        Semester {row.semester}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right font-tabular text-[#374151] dark:text-[#D1D5DB]">
                      {row.courseCount}
                    </td>
                    <td className="py-2.5 px-4 text-right font-tabular font-ut-bold text-[#111827] dark:text-white">
                      {row.totalSks}
                    </td>
                    <td className="py-2.5 px-4 text-right font-tabular text-[#374151] dark:text-[#D1D5DB]">
                      {formatGpa(row.totalMutu)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-tabular font-ut-bold bg-[#FFFDF2] dark:bg-[#191506] text-[#7A5C00] dark:text-[#FFD100]">
                      {formatGpa(row.ips)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-tabular text-[#374151] dark:text-[#D1D5DB]">
                      {row.cumulativeSks}
                    </td>
                    <td className="py-2.5 px-4 text-right font-tabular font-ut-bold bg-[#EEF3FA]/60 dark:bg-[#101C36] text-[#0F3D8C] dark:text-[#7EB0FF]">
                      {formatGpa(row.ipk)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {actualSummary.semesters.length > 0 && (
              <tfoot className="bg-[#EEF3FA] dark:bg-[#101829] border-t-2 border-[#C5D4EC] dark:border-[#253B63] text-xs font-ut-bold">
                <tr>
                  <td className="py-2.5 px-4 text-[#0F3D8C] dark:text-[#7EB0FF]">
                    Total Kumulatif
                  </td>
                  <td className="py-2.5 px-4 text-right font-tabular text-[#111827] dark:text-white">
                    {actualSummary.completedCourseCount}
                  </td>
                  <td className="py-2.5 px-4 text-right font-tabular text-[#111827] dark:text-white">
                    {actualSummary.totalSks}
                  </td>
                  <td className="py-2.5 px-4 text-right font-tabular text-[#111827] dark:text-white">
                    {formatGpa(actualSummary.totalMutu)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-tabular text-[#7A5C00] dark:text-[#FFD100]">
                    {formatGpa(actualSummary.latestIps)}
                  </td>
                  <td className="py-2.5 px-4 text-right font-tabular text-[#111827] dark:text-white">
                    {actualSummary.totalSks}
                  </td>
                  <td className="py-2.5 px-4 text-right font-tabular text-[#0F3D8C] dark:text-[#FFD100]">
                    {formatGpa(actualSummary.ipk)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </section>
    </div>
  );
};
