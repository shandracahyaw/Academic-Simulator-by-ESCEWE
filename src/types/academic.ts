export type CourseType = 'non-practical' | 'practical' | 'no-uas' | 'tap';
export type Difficulty = 'easy' | 'medium' | 'hard';
export type CourseStatus = 'planned' | 'in-progress' | 'completed' | 'repeated';
export type LetterGrade = 'A' | 'A-' | 'B' | 'B-' | 'C' | 'C-' | 'D' | 'E';
export type RetakePolicy = 'original-only' | 'highest' | 'latest';

export interface StudentProfile {
  nim: string;
  nama: string;
  prodi: string;
  fakultas: string;
  utDaerah: string;
  updatedAt: string;
}

export interface LocalAuthRecord {
  username: string;
  passwordHash: string;
  salt: string;
  iterations: number;
  createdAt: string;
}

export interface SessionRecord {
  token: string;
  username: string;
  rememberMe: boolean;
  createdAt: number;
  lastActiveAt: number;
}

export interface GradePointRule {
  letter: LetterGrade;
  point: number;
}

export interface DifficultyThresholdRule {
  letter: LetterGrade;
  minScore: number;
}

export interface WeightingRule {
  tutonWeight: number;
  uasWeight: number;
}

export interface ReferenceConfig {
  gradePoints: GradePointRule[];
  difficultyThresholds: Record<Difficulty, DifficultyThresholdRule[]>;
  weightings: Record<CourseType, WeightingRule>;
}

export interface Course {
  id: string;
  semester: number;
  code: string;
  name: string;
  sks: number;
  type: CourseType;
  difficulty: Difficulty;
  status: CourseStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GradeRecord {
  id: string;
  courseId?: string;
  semester: number;
  code: string;
  name: string;
  sks: number;
  type: CourseType;
  difficulty: Difficulty;
  tuton: number | null;
  uas: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface OfficialLkamRecord {
  id: string;
  semester: number;
  officialSks: number;
  officialIps: number;
  officialIpk: number;
  courseCode?: string;
  courseName?: string;
  officialGrade?: LetterGrade | '';
  note?: string;
  createdAt: string;
  updatedAt: string;
}

export interface RetakeEntry {
  id: string;
  gradeRecordId: string;
  courseCode: string;
  courseName: string;
  sks: number;
  type: CourseType;
  difficulty: Difficulty;
  semesterOriginal: number;
  semesterRetake: number;
  originalTuton: number;
  originalUas: number;
  originalNa: number;
  originalGrade: LetterGrade;
  originalPoint: number;
  newTuton: number;
  newUas: number;
  newNa: number;
  newGrade: LetterGrade;
  newPoint: number;
  note?: string;
  createdAt: string;
}

export interface SimulationCourse {
  id: string;
  semester: number;
  code: string;
  name: string;
  sks: number;
  type: CourseType;
  difficulty: Difficulty;
  tuton: number | null;
  uas: number | null;
}

export interface SimulationRetakeItem {
  id: string;
  gradeRecordId: string;
  courseCode: string;
  courseName: string;
  sks: number;
  type: CourseType;
  difficulty: Difficulty;
  originalGrade: LetterGrade;
  originalPoint: number;
  targetTuton: number;
  targetUas: number;
}

export interface SimulationScenario {
  id: string;
  name: string;
  description: string;
  futureCourses: SimulationCourse[];
  retakeSimulations: SimulationRetakeItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  autoLogoutMinutes: number;
  targetTotalSks: number;
  lastBackupAt?: string;
}

export interface SemesterSummary {
  semester: number;
  totalSks: number;
  totalMutu: number;
  ips: number;
  cumulativeSks: number;
  cumulativeMutu: number;
  ipk: number;
  courseCount: number;
}

export interface FullBackupPayload {
  schemaVersion: number;
  exportedAt: string;
  appName: 'UT Academic Simulator';
  studentProfile: StudentProfile | null;
  referenceConfig: ReferenceConfig;
  appSettings: AppSettings;
  courses: Course[];
  grades: GradeRecord[];
  lkamRecords: OfficialLkamRecord[];
  retakes: RetakeEntry[];
  scenarios: SimulationScenario[];
}

export type ActiveTab =
  | 'dashboard'
  | 'referensi'
  | 'mata-kuliah'
  | 'input-nilai'
  | 'rekap'
  | 'simulasi';
