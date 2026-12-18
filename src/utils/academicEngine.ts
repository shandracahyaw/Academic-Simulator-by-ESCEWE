import {
  CourseType,
  Difficulty,
  GradeRecord,
  LetterGrade,
  ReferenceConfig,
  RetakeEntry,
  RetakePolicy,
  SemesterSummary,
} from '../types/academic';

export const DEFAULT_REFERENCE_CONFIG: ReferenceConfig = {
  gradePoints: [
    { letter: 'A', point: 4.0 },
    { letter: 'A-', point: 3.5 },
    { letter: 'B', point: 3.0 },
    { letter: 'B-', point: 2.5 },
    { letter: 'C', point: 2.0 },
    { letter: 'C-', point: 1.5 },
    { letter: 'D', point: 1.0 },
    { letter: 'E', point: 0.0 },
  ],
  difficultyThresholds: {
    easy: [
      { letter: 'A', minScore: 80 },
      { letter: 'A-', minScore: 75 },
      { letter: 'B', minScore: 70 },
      { letter: 'B-', minScore: 60 },
      { letter: 'C', minScore: 55 },
      { letter: 'C-', minScore: 50 },
      { letter: 'D', minScore: 40 },
      { letter: 'E', minScore: 0 },
    ],
    medium: [
      { letter: 'A', minScore: 75 },
      { letter: 'A-', minScore: 70 },
      { letter: 'B', minScore: 65 },
      { letter: 'B-', minScore: 55 },
      { letter: 'C', minScore: 50 },
      { letter: 'C-', minScore: 45 },
      { letter: 'D', minScore: 35 },
      { letter: 'E', minScore: 0 },
    ],
    hard: [
      { letter: 'A', minScore: 70 },
      { letter: 'A-', minScore: 65 },
      { letter: 'B', minScore: 60 },
      { letter: 'B-', minScore: 50 },
      { letter: 'C', minScore: 45 },
      { letter: 'C-', minScore: 40 },
      { letter: 'D', minScore: 30 },
      { letter: 'E', minScore: 0 },
    ],
  },
  weightings: {
    'non-practical': { tutonWeight: 30, uasWeight: 70 },
    practical: { tutonWeight: 50, uasWeight: 50 },
    'no-uas': { tutonWeight: 100, uasWeight: 0 },
    tap: { tutonWeight: 30, uasWeight: 70 },
  },
};

export const COURSE_TYPE_OPTIONS: {
  value: CourseType;
  label: string;
  shortLabel: string;
}[] = [
  { value: 'non-practical', label: 'Non-BPro', shortLabel: 'Non-BPro' },
  { value: 'practical', label: 'BPro', shortLabel: 'BPro' },
  { value: 'no-uas', label: 'Tanpa UAS', shortLabel: 'Tanpa UAS' },
  { value: 'tap', label: 'TAP (Tugas Akhir Program)', shortLabel: 'TAP' },
];

export const LETTER_GRADE_ORDER: LetterGrade[] = [
  'A',
  'A-',
  'B',
  'B-',
  'C',
  'C-',
  'D',
  'E',
];

export const DEFAULT_SEMESTERS = [1, 2, 3, 4, 5, 6, 7, 8];

export function formatScore(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00';
}

export function formatGpa(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00';
}

export function formatSemesterAcademicYear(semester: number): string {
  const safeSem = Math.max(1, Math.floor(semester));
  const startYear = 2024 + Math.floor((safeSem - 1) / 2);
  const endYear = startYear + 1;
  return `${startYear}/${endYear} (${safeSem})`;
}

export function isValidScore(val: number | null | undefined): val is number {
  return typeof val === 'number' && Number.isFinite(val) && val >= 0 && val <= 100;
}

export function calculateNA(
  tuton: number,
  uas: number,
  type: CourseType,
  ref: ReferenceConfig = DEFAULT_REFERENCE_CONFIG
): number {
  const weights = ref.weightings[type] ?? DEFAULT_REFERENCE_CONFIG.weightings[type];
  const tWeight = weights.tutonWeight / 100;
  const uWeight = weights.uasWeight / 100;
  // Preserve full floating precision in intermediate calculation
  return tuton * tWeight + uas * uWeight;
}

export function convertNaToLetter(
  na: number,
  difficulty: Difficulty,
  ref: ReferenceConfig = DEFAULT_REFERENCE_CONFIG
): LetterGrade {
  const rules =
    ref.difficultyThresholds[difficulty] ??
    DEFAULT_REFERENCE_CONFIG.difficultyThresholds[difficulty];

  // Sort non-E thresholds descending by minScore and pick highest qualifying threshold
  const sorted = [...rules]
    .filter((r) => r.letter !== 'E')
    .sort((a, b) => b.minScore - a.minScore);

  // Use a tiny epsilon only for IEEE-754 floating point edge cases like 79.99999999999999 -> 80
  const epsilon = 1e-9;
  for (const rule of sorted) {
    if (na + epsilon >= rule.minScore) {
      return rule.letter;
    }
  }
  return 'E';
}

export function convertLetterToPoint(
  letter: LetterGrade,
  ref: ReferenceConfig = DEFAULT_REFERENCE_CONFIG
): number {
  const found = ref.gradePoints.find((g) => g.letter === letter);
  return found ? found.point : 0;
}

export interface ComputedGradeResult {
  isComplete: boolean;
  na: number | null;
  letter: LetterGrade | null;
  point: number | null;
  mutu: number | null;
  error?: string;
}

export function computeCourseGrade(
  tuton: number | null | undefined,
  uas: number | null | undefined,
  sks: number,
  type: CourseType,
  difficulty: Difficulty,
  ref: ReferenceConfig = DEFAULT_REFERENCE_CONFIG
): ComputedGradeResult {
  if (!Number.isFinite(sks) || sks <= 0) {
    return {
      isComplete: false,
      na: null,
      letter: null,
      point: null,
      mutu: null,
      error: 'SKS harus lebih besar dari 0.',
    };
  }

  const weights =
    ref.weightings[type] ?? DEFAULT_REFERENCE_CONFIG.weightings[type];
  const requiresUas = type !== 'no-uas' && (weights?.uasWeight ?? 0) > 0;

  if (
    tuton === null ||
    tuton === undefined ||
    (requiresUas && (uas === null || uas === undefined))
  ) {
    return {
      isComplete: false,
      na: null,
      letter: null,
      point: null,
      mutu: null,
    };
  }

  const effectiveUas = requiresUas
    ? (uas as number)
    : uas !== null && uas !== undefined
    ? uas
    : 0;

  if (
    !isValidScore(tuton) ||
    (requiresUas && !isValidScore(uas)) ||
    (!requiresUas && uas !== null && uas !== undefined && !isValidScore(uas))
  ) {
    return {
      isComplete: false,
      na: null,
      letter: null,
      point: null,
      mutu: null,
      error: 'Nilai Tuton dan UAS harus di antara 0 sampai 100.',
    };
  }

  const na = calculateNA(tuton, effectiveUas, type, ref);
  const letter = convertNaToLetter(na, difficulty, ref);
  const point = convertLetterToPoint(letter, ref);
  const mutu = sks * point;

  return {
    isComplete: true,
    na,
    letter,
    point,
    mutu,
  };
}

export interface EffectiveGradeItem {
  record: GradeRecord;
  na: number;
  letter: LetterGrade;
  point: number;
  mutu: number;
  isRetakeAdjusted: boolean;
}

export function computeAcademicSummary(
  grades: GradeRecord[],
  retakes: RetakeEntry[] = [],
  policy: RetakePolicy = 'original-only',
  ref: ReferenceConfig = DEFAULT_REFERENCE_CONFIG
): {
  semesters: SemesterSummary[];
  effectiveItems: EffectiveGradeItem[];
  totalSks: number;
  totalMutu: number;
  ipk: number;
  latestIps: number;
  currentSemester: number;
  completedCourseCount: number;
} {
  const retakesByGradeId = new Map<string, RetakeEntry[]>();
  if (policy !== 'original-only') {
    for (const r of retakes) {
      const list = retakesByGradeId.get(r.gradeRecordId) ?? [];
      list.push(r);
      retakesByGradeId.set(r.gradeRecordId, list);
    }
  }

  const effectiveItems: EffectiveGradeItem[] = [];

  for (const record of grades) {
    const baseResult = computeCourseGrade(
      record.tuton,
      record.uas,
      record.sks,
      record.type,
      record.difficulty,
      ref
    );
    if (!baseResult.isComplete || baseResult.na === null || baseResult.letter === null || baseResult.point === null || baseResult.mutu === null) {
      continue;
    }

    let finalNa = baseResult.na;
    let finalLetter = baseResult.letter;
    let finalPoint = baseResult.point;
    let finalMutu = baseResult.mutu;
    let isRetakeAdjusted = false;

    if (policy !== 'original-only') {
      const candidateRetakes = retakesByGradeId.get(record.id) ?? [];
      if (candidateRetakes.length > 0) {
        if (policy === 'latest') {
          const sorted = [...candidateRetakes].sort((a, b) =>
            b.createdAt.localeCompare(a.createdAt)
          );
          const chosen = sorted[0];
          finalNa = chosen.newNa;
          finalLetter = chosen.newGrade;
          finalPoint = convertLetterToPoint(chosen.newGrade, ref);
          finalMutu = record.sks * finalPoint;
          isRetakeAdjusted = true;
        } else if (policy === 'highest') {
          let bestPoint = baseResult.point;
          let bestNa = baseResult.na;
          let bestLetter = baseResult.letter;
          for (const candidate of candidateRetakes) {
            const p = convertLetterToPoint(candidate.newGrade, ref);
            if (p > bestPoint || (p === bestPoint && candidate.newNa > bestNa)) {
              bestPoint = p;
              bestNa = candidate.newNa;
              bestLetter = candidate.newGrade;
              isRetakeAdjusted = true;
            }
          }
          finalNa = bestNa;
          finalLetter = bestLetter;
          finalPoint = bestPoint;
          finalMutu = record.sks * bestPoint;
        }
      }
    }

    effectiveItems.push({
      record,
      na: finalNa,
      letter: finalLetter,
      point: finalPoint,
      mutu: finalMutu,
      isRetakeAdjusted,
    });
  }

  effectiveItems.sort(
    (a, b) =>
      a.record.semester - b.record.semester ||
      a.record.code.localeCompare(b.record.code)
  );

  const bySemester = new Map<number, EffectiveGradeItem[]>();
  for (const item of effectiveItems) {
    const sem = item.record.semester;
    const list = bySemester.get(sem) ?? [];
    list.push(item);
    bySemester.set(sem, list);
  }

  const sortedSemesters = Array.from(bySemester.keys()).sort((a, b) => a - b);
  const summaries: SemesterSummary[] = [];

  let cumulativeSks = 0;
  let cumulativeMutu = 0;

  for (const sem of sortedSemesters) {
    const items = bySemester.get(sem) ?? [];
    const semSks = items.reduce((sum, it) => sum + it.record.sks, 0);
    const semMutu = items.reduce((sum, it) => sum + it.mutu, 0);
    const ips = semSks > 0 ? semMutu / semSks : 0;

    cumulativeSks += semSks;
    cumulativeMutu += semMutu;
    const ipk = cumulativeSks > 0 ? cumulativeMutu / cumulativeSks : 0;

    summaries.push({
      semester: sem,
      totalSks: semSks,
      totalMutu: semMutu,
      ips,
      cumulativeSks,
      cumulativeMutu,
      ipk,
      courseCount: items.length,
    });
  }

  const latestSummary = summaries.length > 0 ? summaries[summaries.length - 1] : null;

  return {
    semesters: summaries,
    effectiveItems,
    totalSks: cumulativeSks,
    totalMutu: cumulativeMutu,
    ipk: cumulativeSks > 0 ? cumulativeMutu / cumulativeSks : 0,
    latestIps: latestSummary ? latestSummary.ips : 0,
    currentSemester: latestSummary ? latestSummary.semester : 1,
    completedCourseCount: effectiveItems.length,
  };
}

export function calculateMinRequiredUas(
  tuton: number,
  targetLetter: LetterGrade,
  type: CourseType,
  difficulty: Difficulty,
  ref: ReferenceConfig = DEFAULT_REFERENCE_CONFIG
): {
  targetMinScore: number;
  requiredUas: number;
  achievable: boolean;
  alreadyMet: boolean;
} {
  const rules =
    ref.difficultyThresholds[difficulty] ??
    DEFAULT_REFERENCE_CONFIG.difficultyThresholds[difficulty];
  const targetRule = rules.find((r) => r.letter === targetLetter);
  const targetMinScore = targetRule ? targetRule.minScore : 0;

  const weights = ref.weightings[type] ?? DEFAULT_REFERENCE_CONFIG.weightings[type];
  const tWeight = weights.tutonWeight / 100;
  const uWeight = weights.uasWeight / 100;

  if (uWeight <= 0) {
    const na = tuton * tWeight;
    return {
      targetMinScore,
      requiredUas: 0,
      achievable: na >= targetMinScore,
      alreadyMet: na >= targetMinScore,
    };
  }

  const rawRequired = (targetMinScore - tuton * tWeight) / uWeight;
  if (rawRequired <= 0) {
    return {
      targetMinScore,
      requiredUas: 0,
      achievable: true,
      alreadyMet: true,
    };
  }

  return {
    targetMinScore,
    requiredUas: rawRequired,
    achievable: rawRequired <= 100,
    alreadyMet: false,
  };
}

export function calculateTargetGpaPlan(
  currentMutu: number,
  currentSks: number,
  remainingSks: number,
  targetIpk: number
): {
  achievable: boolean;
  requiredAvgPoint: number;
  totalProjectedSks: number;
  totalTargetMutu: number;
  neededMutu: number;
} {
  const totalProjectedSks = currentSks + remainingSks;
  if (remainingSks <= 0) {
    const currentIpk = currentSks > 0 ? currentMutu / currentSks : 0;
    return {
      achievable: currentIpk >= targetIpk,
      requiredAvgPoint: 0,
      totalProjectedSks,
      totalTargetMutu: currentMutu,
      neededMutu: 0,
    };
  }

  const totalTargetMutu = targetIpk * totalProjectedSks;
  const neededMutu = totalTargetMutu - currentMutu;
  const requiredAvgPoint = neededMutu / remainingSks;

  return {
    achievable: requiredAvgPoint <= 4.0 && targetIpk <= 4.0 && targetIpk >= 0,
    requiredAvgPoint: Math.max(0, requiredAvgPoint),
    totalProjectedSks,
    totalTargetMutu,
    neededMutu: Math.max(0, neededMutu),
  };
}

export interface BoundaryTestResult {
  difficulty: Difficulty;
  letter: LetterGrade;
  minScore: number;
  gotLetter: LetterGrade;
  passed: boolean;
}

export function runGradeBoundaryTests(
  ref: ReferenceConfig = DEFAULT_REFERENCE_CONFIG
): BoundaryTestResult[] {
  const results: BoundaryTestResult[] = [];
  const difficulties: Difficulty[] = ['easy', 'medium', 'hard'];

  for (const diff of difficulties) {
    const rules = ref.difficultyThresholds[diff];
    for (const rule of rules) {
      const testScore = rule.letter === 'E' ? 0 : rule.minScore;
      const gotLetter = convertNaToLetter(testScore, diff, ref);
      results.push({
        difficulty: diff,
        letter: rule.letter,
        minScore: rule.minScore,
        gotLetter,
        passed: gotLetter === rule.letter,
      });
    }
  }
  return results;
}

export function getCourseTypeLabel(type: CourseType): string {
  switch (type) {
    case 'non-practical':
      return 'Non-BPro';
    case 'practical':
      return 'BPro';
    case 'no-uas':
      return 'Tanpa UAS';
    case 'tap':
      return 'TAP (Tugas Akhir Program)';
    default:
      return 'Non-BPro';
  }
}

export function getDifficultyLabel(diff: Difficulty): string {
  switch (diff) {
    case 'easy':
      return 'Mudah';
    case 'medium':
      return 'Sedang';
    case 'hard':
      return 'Sulit';
  }
}

export function getStatusLabel(status: string): string {
  switch (status) {
    case 'planned':
      return 'Direncanakan';
    case 'in-progress':
      return 'Sedang Ditempuh';
    case 'completed':
      return 'Selesai';
    case 'repeated':
      return 'Mengulang';
    default:
      return status;
  }
}
