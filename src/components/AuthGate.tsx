import React, { useState } from 'react';
import {
  Eye,
  EyeOff,
  Lock,
  Maximize2,
  Minimize2,
  Moon,
  ShieldAlert,
  Sun,
  UserCheck,
} from 'lucide-react';
import { LocalAuthRecord, StudentProfile } from '../types/academic';
import {
  createPasswordHash,
  getRememberPreference,
  verifyPassword,
} from '../utils/cryptoAuth';
import { UT_LOGO_URL } from '../utils/pdfGenerator';
import { AppTheme } from '../utils/theme';
import { useFullscreen } from '../utils/useFullscreen';

interface AuthGateProps {
  existingAuth: LocalAuthRecord | null;
  theme: AppTheme;
  onToggleTheme: () => void;
  onCompleteSetup: (
    auth: LocalAuthRecord,
    profile: StudentProfile,
    rememberMe: boolean
  ) => Promise<void>;
  onLoginSuccess: (username: string, rememberMe: boolean) => void;
}

const UT_FAKULTAS_LIST = [
  'FHISIP (Fakultas Hukum, Ilmu Sosial, dan Ilmu Politik)',
  'FEB (Fakultas Ekonomi dan Bisnis)',
  'FKIP (Fakultas Keguruan dan Ilmu Pendidikan)',
  'FST (Fakultas Sains dan Teknologi)',
  'Sekolah Pascasarjana',
];

const UT_DAERAH_SUGGESTIONS = [
  'UT Jakarta',
  'UT Bogor',
  'UT Bandung',
  'UT Serang',
  'UT Purwokerto',
  'UT Semarang',
  'UT Surakarta',
  'UT Yogyakarta',
  'UT Surabaya',
  'UT Malang',
  'UT Jember',
  'UT Medan',
  'UT Padang',
  'UT Pekanbaru',
  'UT Palembang',
  'UT Bandar Lampung',
  'UT Pontianak',
  'UT Banjarmasin',
  'UT Samarinda',
  'UT Makassar',
  'UT Manado',
  'UT Denpasar',
  'UT Mataram',
  'UT Kupang',
  'UT Jayapura',
  'UT Layanan Luar Negeri',
];

export const AuthGate: React.FC<AuthGateProps> = ({
  existingAuth,
  theme,
  onToggleTheme,
  onCompleteSetup,
  onLoginSuccess,
}) => {
  const isRegistered = Boolean(existingAuth);
  const { isFullscreen, toggleFullscreen } = useFullscreen();

  // Registration state (shown ONLY when no account has ever been registered locally)
  const [nim, setNim] = useState('');
  const [nama, setNama] = useState('');
  const [prodi, setProdi] = useState('');
  const [fakultas, setFakultas] = useState('');
  const [utDaerah, setUtDaerah] = useState('');

  // Shared credentials state
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(() => getRememberPreference());
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (
      !nim.trim() ||
      !nama.trim() ||
      !prodi.trim() ||
      !fakultas.trim() ||
      !utDaerah.trim()
    ) {
      setErrorMsg(
        'Lengkapi seluruh identitas mahasiswa (NIM, Nama, Prodi, Fakultas, dan UT Daerah).'
      );
      return;
    }

    if (username.trim().length < 3) {
      setErrorMsg('Username minimal 3 karakter.');
      return;
    }

    if (password.length < 6) {
      setErrorMsg('Password minimal 6 karakter.');
      return;
    }

    if (password !== confirmPassword) {
      setErrorMsg('Konfirmasi password tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const authRecord = await createPasswordHash(password, username.trim());
      const profile: StudentProfile = {
        nim: nim.trim(),
        nama: nama.trim(),
        prodi: prodi.trim(),
        fakultas: fakultas.trim(),
        utDaerah: utDaerah.trim(),
        updatedAt: new Date().toISOString(),
      };
      await onCompleteSetup(authRecord, profile, rememberMe);
    } catch {
      setErrorMsg('Gagal menyimpan konfigurasi akun lokal. Coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!existingAuth) {
      setErrorMsg('Akun lokal belum dikonfigurasi.');
      return;
    }

    if (!username.trim() || !password) {
      setErrorMsg('Username dan password wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      const usernameMatches =
        username.trim().toLowerCase() === existingAuth.username.toLowerCase();
      const passwordValid = await verifyPassword(password, existingAuth);

      if (!usernameMatches || !passwordValid) {
        setErrorMsg('Username atau password tidak sesuai.');
        setSubmitting(false);
        return;
      }

      onLoginSuccess(existingAuth.username, rememberMe);
    } catch {
      setErrorMsg('Terjadi kendala saat memverifikasi kredensial.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FDF8E4] dark:bg-black text-[#111827] dark:text-[#F3F4F6] transition-colors">
      {/* Official UT Reflex Blue Header Bar */}
      <header className="bg-[#0F3D8C] dark:bg-[#07142B] border-b-4 border-[#FFD100] px-4 py-4 sm:px-8">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="bg-white rounded-md p-1.5 shrink-0">
              <img
                src={UT_LOGO_URL}
                alt="Logo Universitas Terbuka"
                className="h-9 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <div>
              <h1 className="font-ut-bold text-white text-lg sm:text-xl tracking-tight leading-tight">
                UT Academic Simulator
              </h1>
              <p className="font-ut-light text-xs text-blue-100">
                Personal Academic Information &amp; Analytics System
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Keluar dari Layar Penuh' : 'Mode Layar Penuh'}
              title={isFullscreen ? 'Keluar dari Layar Penuh' : 'Layar Penuh'}
              className="p-2 bg-[#0B2E6B] dark:bg-[#111827] hover:bg-[#092557] dark:hover:bg-[#1F2937] text-white border border-blue-700/60 dark:border-[#262629] rounded-md transition-colors flex items-center justify-center cursor-pointer shrink-0"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-[#FFD100]" />
              ) : (
                <Maximize2 className="w-4 h-4 text-[#FFD100]" />
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'amoled'
                  ? 'Beralih ke Tema Terang Buttercream'
                  : 'Beralih ke Tema Dark AMOLED'
              }
              className="px-3 py-2 text-xs font-ut-bold bg-[#0B2E6B] dark:bg-[#111827] hover:bg-[#092557] dark:hover:bg-[#1F2937] text-white border border-blue-700/60 dark:border-[#262629] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer shrink-0"
            >
              {theme === 'amoled' ? (
                <>
                  <Sun className="w-3.5 h-3.5 text-[#FFD100]" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="w-3.5 h-3.5 text-[#FFD100]" />
                  <span>AMOLED</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div
          className={`w-full ${
            isRegistered ? 'max-w-md' : 'max-w-2xl'
          } bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg shadow-sm overflow-hidden`}
        >
          {/* Card Top Header */}
          <div className="px-6 pt-7 pb-5 border-b border-[#E6E8EC] dark:border-[#242428] flex flex-col items-center text-center">
            <div className="bg-white rounded-md p-2 mb-3">
              <img
                src={UT_LOGO_URL}
                alt="Logo Resmi Universitas Terbuka"
                className="h-16 w-auto object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
            <h2 className="font-ut-bold text-xl text-[#0F3D8C] dark:text-[#7EB0FF]">
              UT Academic Simulator
            </h2>
            {isRegistered && (
              <p className="font-ut-light text-sm text-[#4B5565] dark:text-[#9CA3AF] mt-1 max-w-md">
                Masuk ke ruang akademik pribadi Anda untuk mengelola mata kuliah,
                nilai, dan simulasi IPK.
              </p>
            )}
          </div>

          {/* Form Body */}
          <div className="p-6 sm:p-7">
            {errorMsg && (
              <div
                role="alert"
                className="mb-5 px-3.5 py-2.5 rounded-md bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-sm flex items-start gap-2.5"
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-red-700 dark:text-red-400" />
                <span>{errorMsg}</span>
              </div>
            )}

            {!isRegistered ? (
              <form
                onSubmit={handleRegisterSubmit}
                className="space-y-5"
                noValidate
              >
                <div>
                  <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF] mb-3 pb-1.5 border-b border-[#E6E8EC] dark:border-[#242428]">
                    Identitas Mahasiswa
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-nim"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        NIM
                      </label>
                      <input
                        id="reg-nim"
                        type="text"
                        inputMode="numeric"
                        value={nim}
                        onChange={(e) => setNim(e.target.value)}
                        placeholder="Contoh: 043918274"
                        className="w-full px-3 py-2.5 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-nama"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        Nama Lengkap
                      </label>
                      <input
                        id="reg-nama"
                        type="text"
                        value={nama}
                        onChange={(e) => setNama(e.target.value)}
                        placeholder="Sesuai kartu mahasiswa UT"
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-prodi"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        Program Studi (Prodi)
                      </label>
                      <input
                        id="reg-prodi"
                        type="text"
                        value={prodi}
                        onChange={(e) => setProdi(e.target.value)}
                        placeholder="Contoh: S1 Sistem Informasi"
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-fakultas"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        Fakultas
                      </label>
                      <input
                        id="reg-fakultas"
                        list="ut-fakultas-options"
                        type="text"
                        value={fakultas}
                        onChange={(e) => setFakultas(e.target.value)}
                        placeholder="Pilih atau ketik Fakultas"
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                        required
                      />
                      <datalist id="ut-fakultas-options">
                        {UT_FAKULTAS_LIST.map((f) => (
                          <option key={f} value={f} />
                        ))}
                      </datalist>
                    </div>
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="reg-ut-daerah"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        UT Daerah
                      </label>
                      <input
                        id="reg-ut-daerah"
                        list="ut-daerah-options"
                        type="text"
                        value={utDaerah}
                        onChange={(e) => setUtDaerah(e.target.value)}
                        placeholder="Contoh: UT Jakarta / UT Surabaya"
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                        required
                      />
                      <datalist id="ut-daerah-options">
                        {UT_DAERAH_SUGGESTIONS.map((d) => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF] mb-3 pb-1.5 border-b border-[#E6E8EC] dark:border-[#242428]">
                    Akses Masuk Privat
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="reg-username"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        Username
                      </label>
                      <input
                        id="reg-username"
                        type="text"
                        autoComplete="username"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="Buat username lokal (min. 3 karakter)"
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                        required
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="reg-password"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        Password
                      </label>
                      <div className="relative">
                        <input
                          id="reg-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimal 6 karakter"
                          className="w-full px-3 py-2.5 pr-10 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? 'Sembunyikan password'
                              : 'Tampilkan password'
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#687385] dark:text-[#9CA3AF] hover:text-[#0F3D8C] dark:hover:text-[#FFD100]"
                        >
                          {showPassword ? (
                            <EyeOff className="w-4 h-4" />
                          ) : (
                            <Eye className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="reg-confirm"
                        className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                      >
                        Konfirmasi Password
                      </label>
                      <input
                        id="reg-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Ulangi password"
                        className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                        required
                      />
                    </div>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-sm text-[#374151] dark:text-[#D1D5DB] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#D6DAE2] dark:border-[#2C2C32] text-[#0F3D8C] focus:ring-[#0F3D8C]"
                  />
                  <span>Ingat sesi saya di perangkat ini</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-[#0F3D8C] hover:bg-[#0B2E6B] disabled:opacity-60 text-white font-ut-bold text-sm rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <UserCheck className="w-4 h-4 text-[#FFD100]" />
                  <span>{submitting ? 'Menyimpan...' : 'Daftar & Login'}</span>
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleLoginSubmit}
                className="space-y-4"
                noValidate
              >
                <div>
                  <label
                    htmlFor="login-username"
                    className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                  >
                    Username
                  </label>
                  <input
                    id="login-username"
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="Masukkan username"
                    className="w-full px-3 py-2.5 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                    required
                  />
                </div>

                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan password"
                      className="w-full px-3 py-2.5 pr-10 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? 'Sembunyikan password'
                          : 'Tampilkan password'
                      }
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#687385] dark:text-[#9CA3AF] hover:text-[#0F3D8C] dark:hover:text-[#FFD100]"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 text-sm text-[#374151] dark:text-[#D1D5DB] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-[#D6DAE2] dark:border-[#2C2C32] text-[#0F3D8C] focus:ring-[#0F3D8C]"
                  />
                  <span>Ingat sesi (Remember Session)</span>
                </label>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 px-4 bg-[#0F3D8C] hover:bg-[#0B2E6B] disabled:opacity-60 text-white font-ut-bold text-sm rounded-md transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Lock className="w-4 h-4 text-[#FFD100]" />
                  <span>{submitting ? 'Memverifikasi...' : 'Login'}</span>
                </button>
              </form>
            )}

            <div className="mt-6 pt-4 border-t border-[#E6E8EC] dark:border-[#242428] text-center text-xs font-ut-light text-[#5A6577] dark:text-[#9CA3AF]">
              <p>Copyright 2026</p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
