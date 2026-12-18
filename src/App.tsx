import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calculator,
  FileSpreadsheet,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  Scale,
  Settings,
  Sun,
} from 'lucide-react';
import { AuthGate } from './components/AuthGate';
import { DashboardView } from './components/DashboardView';
import { DataMataKuliahView } from './components/DataMataKuliahView';
import { InputNilaiView } from './components/InputNilaiView';
import { ReferensiNilaiView } from './components/ReferensiNilaiView';
import { RekapIpsIpkView } from './components/RekapIpsIpkView';
import { SettingsBackupModal } from './components/SettingsBackupModal';
import { SimulasiAkademikView } from './components/SimulasiAkademikView';
import {
  ActiveTab,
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
} from './types/academic';
import {
  computeAcademicSummary,
  DEFAULT_REFERENCE_CONFIG,
} from './utils/academicEngine';
import {
  clearSession,
  loadSession,
  saveSession,
  touchSessionActivity,
} from './utils/cryptoAuth';
import { downloadTranskripPdf, UT_LOGO_URL } from './utils/pdfGenerator';
import {
  createDefaultScenarios,
  dbApi,
  DEFAULT_APP_SETTINGS,
} from './utils/storageDb';
import { AppTheme, applyTheme, getInitialTheme } from './utils/theme';
import { useFullscreen } from './utils/useFullscreen';

const NAV_TABS: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'referensi',
    label: 'Referensi Nilai',
    icon: <Scale className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'mata-kuliah',
    label: 'Data Mata Kuliah',
    icon: <BookOpen className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'input-nilai',
    label: 'Input Nilai',
    icon: <Calculator className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'rekap',
    label: 'Rekap IPS & IPK',
    icon: <FileSpreadsheet className="w-4 h-4 shrink-0" />,
  },
  {
    id: 'simulasi',
    label: 'Simulasi Akademik',
    icon: <FlaskConical className="w-4 h-4 shrink-0" />,
  },
];

export default function App() {
  const [theme, setTheme] = useState<AppTheme>(() => getInitialTheme());
  const { isFullscreen, toggleFullscreen } = useFullscreen();
  const [loading, setLoading] = useState(true);
  const [authRecord, setAuthRecord] = useState<LocalAuthRecord | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [profile, setProfile] = useState<StudentProfile | null>(null);
  const [refConfig, setRefConfig] = useState<ReferenceConfig>(
    DEFAULT_REFERENCE_CONFIG
  );
  const [appSettings, setAppSettings] = useState<AppSettings>(
    DEFAULT_APP_SETTINGS
  );
  const [courses, setCourses] = useState<Course[]>([]);
  const [grades, setGrades] = useState<GradeRecord[]>([]);
  const [lkamRecords, setLkamRecords] = useState<OfficialLkamRecord[]>([]);
  const [retakes, setRetakes] = useState<RetakeEntry[]>([]);
  const [scenarios, setScenarios] = useState<SimulationScenario[]>([]);

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [preselectedCourse, setPreselectedCourse] = useState<Course | null>(
    null
  );
  const [settingsOpen, setSettingsOpen] = useState(false);

  // Sync theme with <html> class
  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'amoled' : 'light'));
  }, []);

  // Initial Hydrate from IndexedDB
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const [
          auth,
          prof,
          ref,
          settings,
          crs,
          grds,
          lkam,
          rtk,
          scns,
        ] = await Promise.all([
          dbApi.getAuth(),
          dbApi.getStudentProfile(),
          dbApi.getReferenceConfig(),
          dbApi.getAppSettings(),
          dbApi.getCourses(),
          dbApi.getGrades(),
          dbApi.getLkamRecords(),
          dbApi.getRetakes(),
          dbApi.getScenarios(),
        ]);

        if (!mounted) return;
        setAuthRecord(auth);
        setProfile(prof);
        setRefConfig(ref);
        setAppSettings(settings);
        setCourses(crs);
        setGrades(grds);
        setLkamRecords(lkam);
        setRetakes(rtk);

        if (scns.length === 0) {
          const defaults = createDefaultScenarios();
          await dbApi.saveScenarios(defaults);
          if (mounted) setScenarios(defaults);
        } else {
          setScenarios(scns);
        }

        if (auth) {
          const validSession = loadSession(settings.autoLogoutMinutes);
          if (
            validSession &&
            validSession.username.toLowerCase() === auth.username.toLowerCase()
          ) {
            setIsAuthenticated(true);
            touchSessionActivity();
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogout = useCallback(() => {
    clearSession();
    setIsAuthenticated(false);
    setSettingsOpen(false);
    setActiveTab('dashboard');
  }, []);

  // Inactivity Auto-Logout Watcher
  useEffect(() => {
    if (!isAuthenticated || appSettings.autoLogoutMinutes <= 0) return;

    const onActivity = () => touchSessionActivity();
    window.addEventListener('pointerdown', onActivity);
    window.addEventListener('keydown', onActivity);

    const interval = window.setInterval(() => {
      const current = loadSession(appSettings.autoLogoutMinutes);
      if (!current) {
        handleLogout();
      }
    }, 30000);

    return () => {
      window.removeEventListener('pointerdown', onActivity);
      window.removeEventListener('keydown', onActivity);
      window.clearInterval(interval);
    };
  }, [isAuthenticated, appSettings.autoLogoutMinutes, handleLogout]);

  const handleCompleteSetup = async (
    auth: LocalAuthRecord,
    studentProfile: StudentProfile,
    rememberMe: boolean
  ) => {
    await dbApi.saveAuth(auth);
    await dbApi.saveStudentProfile(studentProfile);
    setAuthRecord(auth);
    setProfile(studentProfile);
    saveSession(auth.username, rememberMe);
    setIsAuthenticated(true);
  };

  const handleLoginSuccess = (username: string, rememberMe: boolean) => {
    saveSession(username, rememberMe);
    setIsAuthenticated(true);
  };

  const handleSaveCourses = async (next: Course[]) => {
    await dbApi.saveCourses(next);
    setCourses(next);
  };

  const handleSaveGrades = async (next: GradeRecord[]) => {
    await dbApi.saveGrades(next);
    setGrades(next);
  };

  const handleSaveRefConfig = async (next: ReferenceConfig) => {
    await dbApi.saveReferenceConfig(next);
    setRefConfig(next);
  };

  const handleSaveLkam = async (next: OfficialLkamRecord[]) => {
    await dbApi.saveLkamRecords(next);
    setLkamRecords(next);
  };

  const handleSaveRetakes = async (next: RetakeEntry[]) => {
    await dbApi.saveRetakes(next);
    setRetakes(next);
  };

  const handleSaveScenarios = async (next: SimulationScenario[]) => {
    await dbApi.saveScenarios(next);
    setScenarios(next);
  };

  const handleSaveProfile = async (next: StudentProfile) => {
    await dbApi.saveStudentProfile(next);
    setProfile(next);
  };

  const handleSaveSettings = async (next: AppSettings) => {
    await dbApi.saveAppSettings(next);
    setAppSettings(next);
  };

  const handleUpdateAuth = async (next: LocalAuthRecord) => {
    await dbApi.saveAuth(next);
    setAuthRecord(next);
  };

  const handleExportJson = async () => {
    const payload = await dbApi.exportFullBackup();
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const dateStamp = new Date().toISOString().slice(0, 10);
    const safeNim = (profile?.nim || 'UT').replace(/[^a-zA-Z0-9_-]/g, '_');
    a.href = url;
    a.download = `UT_Academic_Backup_${safeNim}_${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    const updatedSettings = {
      ...appSettings,
      lastBackupAt: new Date().toISOString(),
    };
    await dbApi.saveAppSettings(updatedSettings);
    setAppSettings(updatedSettings);
  };

  const handleImportJson = async (payload: FullBackupPayload) => {
    await dbApi.importFullBackup(payload);
    const [prof, ref, settings, crs, grds, lkam, rtk, scns] = await Promise.all(
      [
        dbApi.getStudentProfile(),
        dbApi.getReferenceConfig(),
        dbApi.getAppSettings(),
        dbApi.getCourses(),
        dbApi.getGrades(),
        dbApi.getLkamRecords(),
        dbApi.getRetakes(),
        dbApi.getScenarios(),
      ]
    );
    setProfile(prof);
    setRefConfig(ref);
    setAppSettings(settings);
    setCourses(crs);
    setGrades(grds);
    setLkamRecords(lkam);
    setRetakes(rtk);
    setScenarios(scns.length > 0 ? scns : createDefaultScenarios());
  };

  const actualSummary = useMemo(
    () => computeAcademicSummary(grades, [], 'original-only', refConfig),
    [grades, refConfig]
  );

  const handleQuickDownloadTranskrip = async () => {
    await downloadTranskripPdf({
      profile,
      items: actualSummary.effectiveItems,
      ipk: actualSummary.ipk,
      totalSks: actualSummary.totalSks,
      totalMutu: actualSummary.totalMutu,
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FDF8E4] dark:bg-black flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="bg-white rounded-md p-2 inline-block">
            <img
              src={UT_LOGO_URL}
              alt="Logo Universitas Terbuka"
              className="h-14 w-auto object-contain mx-auto"
              referrerPolicy="no-referrer"
            />
          </div>
          <p className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
            Memuat UT Academic Simulator...
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AuthGate
        existingAuth={authRecord}
        theme={theme}
        onToggleTheme={toggleTheme}
        onCompleteSetup={handleCompleteSetup}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#FDF8E4] dark:bg-black text-[#111827] dark:text-[#F3F4F6] transition-colors">
      {/* Official Top Application Header */}
      <header className="bg-[#0F3D8C] dark:bg-[#07142B] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4">
          {/* Left: Official UT Logo + Application Wordmark */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="bg-white rounded p-1 shrink-0">
              <img
                src={UT_LOGO_URL}
                alt="Logo Universitas Terbuka"
                className="h-8 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div className="min-w-0">
              <h1 className="font-ut-bold text-base sm:text-lg leading-tight truncate">
                UT Academic Simulator
              </h1>
              {profile && (
                <p className="hidden sm:block font-ut-light text-xs text-blue-100 truncate">
                  {profile.nama} · NIM {profile.nim}
                </p>
              )}
            </div>
          </div>

          {/* Right: Fullscreen + Theme Toggle + Profile/Backup + Logout */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={
                isFullscreen ? 'Keluar dari Layar Penuh' : 'Mode Layar Penuh'
              }
              title={isFullscreen ? 'Keluar dari Layar Penuh' : 'Layar Penuh'}
              className="p-2 bg-[#0B2E6B] dark:bg-[#111827] hover:bg-[#092557] dark:hover:bg-[#1F2937] text-white border border-blue-700/60 dark:border-[#262629] rounded-md transition-colors flex items-center justify-center shrink-0 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-[#FFD100]" />
              ) : (
                <Maximize2 className="w-4 h-4 text-[#FFD100]" />
              )}
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'amoled'
                  ? 'Beralih ke Tema Terang Buttercream'
                  : 'Beralih ke Tema Dark AMOLED'
              }
              title={
                theme === 'amoled'
                  ? 'Tema Terang (Buttercream)'
                  : 'Tema Dark (AMOLED)'
              }
              className="px-2.5 py-2 text-xs font-ut-bold bg-[#0B2E6B] dark:bg-[#111827] hover:bg-[#092557] dark:hover:bg-[#1F2937] text-white border border-blue-700/60 dark:border-[#262629] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {theme === 'amoled' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FFD100]" />
                  <span className="hidden md:inline">Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#FFD100]" />
                  <span className="hidden md:inline">AMOLED</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="px-3 py-2 text-xs font-ut-bold bg-[#0B2E6B] dark:bg-[#111827] hover:bg-[#092557] dark:hover:bg-[#1F2937] text-white border border-blue-700/60 dark:border-[#262629] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-[#FFD100]" />
              <span className="hidden sm:inline">Profil &amp; Backup</span>
              <span className="sm:hidden">Profil</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="px-3 py-2 text-xs font-ut-bold bg-[#FFD100] hover:bg-[#E8BD00] text-[#0A2960] rounded-md transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Persistent Six-Tab Navigation Bar (NO Hamburger Menu, NO Sidebar) */}
        <nav
          aria-label="Navigasi Utama"
          className="bg-white dark:bg-[#09090B] border-b border-[#D6DAE2] dark:border-[#242428] border-t-2 border-t-[#FFD100]"
        >
          <div className="max-w-7xl mx-auto px-2 sm:px-6">
            <div className="flex items-center overflow-x-auto clean-scroll -mb-px">
              {NAV_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[44px] px-3.5 sm:px-4 py-2.5 text-xs sm:text-sm whitespace-nowrap shrink-0 flex items-center gap-2 border-b-[3px] transition-colors cursor-pointer ${
                      active
                        ? 'border-[#FFD100] bg-[#EEF3FA] dark:bg-[#141A29] text-[#0F3D8C] dark:text-[#FFD100] font-ut-bold'
                        : 'border-transparent text-[#4B5565] dark:text-[#D1D5DB] hover:text-[#0F3D8C] dark:hover:text-white hover:bg-[#FDF8E4] dark:hover:bg-[#141418] font-ut-regular'
                    }`}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </nav>
      </header>

      {/* Main Viewport */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6">
        {activeTab === 'dashboard' && (
          <DashboardView
            profile={profile}
            courses={courses}
            grades={grades}
            scenarios={scenarios}
            refConfig={refConfig}
            appSettings={appSettings}
            theme={theme}
            onNavigate={setActiveTab}
            onExportBackup={handleExportJson}
            onDownloadTranskrip={handleQuickDownloadTranskrip}
          />
        )}

        {activeTab === 'referensi' && (
          <ReferensiNilaiView
            refConfig={refConfig}
            onSaveConfig={handleSaveRefConfig}
          />
        )}

        {activeTab === 'mata-kuliah' && (
          <DataMataKuliahView
            courses={courses}
            onSaveCourses={handleSaveCourses}
            onJumpToGradeInput={(course) => {
              setPreselectedCourse(course);
              setActiveTab('input-nilai');
            }}
          />
        )}

        {activeTab === 'input-nilai' && (
          <InputNilaiView
            courses={courses}
            grades={grades}
            refConfig={refConfig}
            preselectedCourse={preselectedCourse}
            onClearPreselectedCourse={() => setPreselectedCourse(null)}
            onSaveGrades={handleSaveGrades}
          />
        )}

        {activeTab === 'rekap' && (
          <RekapIpsIpkView
            profile={profile}
            grades={grades}
            lkamRecords={lkamRecords}
            retakes={retakes}
            refConfig={refConfig}
            onSaveLkamRecords={handleSaveLkam}
            onSaveRetakes={handleSaveRetakes}
          />
        )}

        {activeTab === 'simulasi' && (
          <SimulasiAkademikView
            grades={grades}
            scenarios={scenarios}
            refConfig={refConfig}
            targetTotalSks={appSettings.targetTotalSks}
            onSaveScenarios={handleSaveScenarios}
          />
        )}
      </main>

      {/* Minimal Quiet Footer */}
      <footer className="bg-white dark:bg-[#09090B] border-t border-[#D6DAE2] dark:border-[#242428] py-3.5 px-4 sm:px-6 text-xs text-[#5A6577] dark:text-[#9CA3AF]">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <span>
            UT Academic Simulator · Penyimpanan Lokal Browser (IndexedDB)
          </span>
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="text-left sm:text-right text-[#0F3D8C] dark:text-[#FFD100] hover:underline font-ut-bold cursor-pointer"
          >
            {appSettings.lastBackupAt
              ? `Backup terakhir: ${new Date(
                  appSettings.lastBackupAt
                ).toLocaleDateString('id-ID')}`
              : 'Belum ada backup JSON — Ekspor cadangan secara berkala'}
          </button>
        </div>
      </footer>

      <SettingsBackupModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        profile={profile}
        authRecord={authRecord}
        appSettings={appSettings}
        onSaveProfile={handleSaveProfile}
        onSaveSettings={handleSaveSettings}
        onUpdateAuth={handleUpdateAuth}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />
    </div>
  );
}
