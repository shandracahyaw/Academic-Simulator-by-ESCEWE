import {
  AppSettings,
  Course,
  FullBackupPayload,
  GradeRecord,
  LocalAuthRecord,
  OfficialLkamRecord,
  ReferenceConfig,
  RetakeEntry,
  SimulationScenario,
  StudentProfile,
} from '../types/academic';
import { DEFAULT_REFERENCE_CONFIG } from './academicEngine';

const DB_NAME = 'ut_academic_simulator_db';
const DB_VERSION = 1;

const STORES = {
  META: 'meta',
  COURSES: 'courses',
  GRADES: 'grades',
  LKAM: 'lkam',
  RETAKES: 'retakes',
  SCENARIOS: 'scenarios',
} as const;

export const DEFAULT_APP_SETTINGS: AppSettings = {
  autoLogoutMinutes: 30,
  targetTotalSks: 144,
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.META)) {
        db.createObjectStore(STORES.META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.COURSES)) {
        db.createObjectStore(STORES.COURSES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.GRADES)) {
        db.createObjectStore(STORES.GRADES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.LKAM)) {
        db.createObjectStore(STORES.LKAM, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.RETAKES)) {
        db.createObjectStore(STORES.RETAKES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORES.SCENARIOS)) {
        db.createObjectStore(STORES.SCENARIOS, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function getMeta<T>(key: string): Promise<T | null> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.META, 'readonly');
    const store = tx.objectStore(STORES.META);
    const req = store.get(key);
    req.onsuccess = () => resolve(req.result ? (req.result.value as T) : null);
    req.onerror = () => reject(req.error);
  });
}

async function setMeta<T>(key: string, value: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORES.META, 'readwrite');
    const store = tx.objectStore(STORES.META);
    const req = store.put({ key, value });
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function replaceStoreItems<T>(storeName: string, items: T[]): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    store.clear();
    for (const item of items) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function putSingleItem<T>(storeName: string, item: T): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function deleteSingleItem(storeName: string, id: string): Promise<void> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export const dbApi = {
  STORES,
  async getAuth(): Promise<LocalAuthRecord | null> {
    return getMeta<LocalAuthRecord>('auth');
  },
  async saveAuth(auth: LocalAuthRecord): Promise<void> {
    return setMeta('auth', auth);
  },
  async getStudentProfile(): Promise<StudentProfile | null> {
    return getMeta<StudentProfile>('studentProfile');
  },
  async saveStudentProfile(profile: StudentProfile): Promise<void> {
    return setMeta('studentProfile', profile);
  },
  async getReferenceConfig(): Promise<ReferenceConfig> {
    const stored = await getMeta<ReferenceConfig>('referenceConfig');
    if (!stored) return DEFAULT_REFERENCE_CONFIG;
    return {
      ...DEFAULT_REFERENCE_CONFIG,
      ...stored,
      weightings: {
        ...DEFAULT_REFERENCE_CONFIG.weightings,
        ...(stored.weightings ?? {}),
      },
    };
  },
  async saveReferenceConfig(config: ReferenceConfig): Promise<void> {
    return setMeta('referenceConfig', config);
  },
  async getAppSettings(): Promise<AppSettings> {
    const stored = await getMeta<AppSettings>('appSettings');
    return stored ?? DEFAULT_APP_SETTINGS;
  },
  async saveAppSettings(settings: AppSettings): Promise<void> {
    return setMeta('appSettings', settings);
  },
  async getCourses(): Promise<Course[]> {
    return getAllFromStore<Course>(STORES.COURSES);
  },
  async saveCourses(courses: Course[]): Promise<void> {
    return replaceStoreItems(STORES.COURSES, courses);
  },
  async getGrades(): Promise<GradeRecord[]> {
    return getAllFromStore<GradeRecord>(STORES.GRADES);
  },
  async saveGrades(grades: GradeRecord[]): Promise<void> {
    return replaceStoreItems(STORES.GRADES, grades);
  },
  async getLkamRecords(): Promise<OfficialLkamRecord[]> {
    return getAllFromStore<OfficialLkamRecord>(STORES.LKAM);
  },
  async saveLkamRecords(records: OfficialLkamRecord[]): Promise<void> {
    return replaceStoreItems(STORES.LKAM, records);
  },
  async getRetakes(): Promise<RetakeEntry[]> {
    return getAllFromStore<RetakeEntry>(STORES.RETAKES);
  },
  async saveRetakes(retakes: RetakeEntry[]): Promise<void> {
    return replaceStoreItems(STORES.RETAKES, retakes);
  },
  async getScenarios(): Promise<SimulationScenario[]> {
    return getAllFromStore<SimulationScenario>(STORES.SCENARIOS);
  },
  async saveScenarios(scenarios: SimulationScenario[]): Promise<void> {
    return replaceStoreItems(STORES.SCENARIOS, scenarios);
  },
  async exportFullBackup(): Promise<FullBackupPayload> {
    const [
      studentProfile,
      referenceConfig,
      appSettings,
      courses,
      grades,
      lkamRecords,
      retakes,
      scenarios,
    ] = await Promise.all([
      this.getStudentProfile(),
      this.getReferenceConfig(),
      this.getAppSettings(),
      this.getCourses(),
      this.getGrades(),
      this.getLkamRecords(),
      this.getRetakes(),
      this.getScenarios(),
    ]);

    return {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      appName: 'UT Academic Simulator',
      studentProfile,
      referenceConfig,
      appSettings,
      courses,
      grades,
      lkamRecords,
      retakes,
      scenarios,
    };
  },
  async importFullBackup(payload: FullBackupPayload): Promise<void> {
    if (!payload || payload.appName !== 'UT Academic Simulator') {
      throw new Error('Format file backup tidak valid untuk UT Academic Simulator.');
    }
    if (payload.studentProfile) {
      await this.saveStudentProfile(payload.studentProfile);
    }
    if (payload.referenceConfig) {
      await this.saveReferenceConfig({
        ...DEFAULT_REFERENCE_CONFIG,
        ...payload.referenceConfig,
        weightings: {
          ...DEFAULT_REFERENCE_CONFIG.weightings,
          ...(payload.referenceConfig.weightings ?? {}),
        },
      });
    }
    if (payload.appSettings) {
      await this.saveAppSettings(payload.appSettings);
    }
    await this.saveCourses(Array.isArray(payload.courses) ? payload.courses : []);
    await this.saveGrades(Array.isArray(payload.grades) ? payload.grades : []);
    await this.saveLkamRecords(
      Array.isArray(payload.lkamRecords) ? payload.lkamRecords : []
    );
    await this.saveRetakes(Array.isArray(payload.retakes) ? payload.retakes : []);
    await this.saveScenarios(Array.isArray(payload.scenarios) ? payload.scenarios : []);
  },
};

export function createDefaultScenarios(): SimulationScenario[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'scenario-optimistic',
      name: 'Optimistic Scenario',
      description: 'Proyeksi target capaian nilai tinggi (A / A-) pada semester mendatang.',
      futureCourses: [],
      retakeSimulations: [],
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'scenario-realistic',
      name: 'Realistic Scenario',
      description: 'Proyeksi realistis berdasarkan tren Tuton dan UAS aktual.',
      futureCourses: [],
      retakeSimulations: [],
      createdAt: now,
      updatedAt: now,
    },
  ];
}
