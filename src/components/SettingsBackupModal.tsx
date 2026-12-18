import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  KeyRound,
  Upload,
  User,
  X,
} from 'lucide-react';
import {
  AppSettings,
  FullBackupPayload,
  LocalAuthRecord,
  StudentProfile,
} from '../types/academic';
import { createPasswordHash, verifyPassword } from '../utils/cryptoAuth';

interface SettingsBackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  profile: StudentProfile | null;
  authRecord: LocalAuthRecord | null;
  appSettings: AppSettings;
  onSaveProfile: (profile: StudentProfile) => Promise<void>;
  onSaveSettings: (settings: AppSettings) => Promise<void>;
  onUpdateAuth: (auth: LocalAuthRecord) => Promise<void>;
  onExportJson: () => Promise<void>;
  onImportJson: (payload: FullBackupPayload) => Promise<void>;
}

export const SettingsBackupModal: React.FC<SettingsBackupModalProps> = ({
  isOpen,
  onClose,
  profile,
  authRecord,
  appSettings,
  onSaveProfile,
  onSaveSettings,
  onUpdateAuth,
  onExportJson,
  onImportJson,
}) => {
  const [tab, setTab] = useState<'profile' | 'backup' | 'security'>('profile');

  const [nim, setNim] = useState(profile?.nim ?? '');
  const [nama, setNama] = useState(profile?.nama ?? '');
  const [prodi, setProdi] = useState(profile?.prodi ?? '');
  const [fakultas, setFakultas] = useState(profile?.fakultas ?? '');
  const [utDaerah, setUtDaerah] = useState(profile?.utDaerah ?? '');
  const [targetTotalSks, setTargetTotalSks] = useState(
    String(appSettings.targetTotalSks || 144)
  );
  const [autoLogoutMinutes, setAutoLogoutMinutes] = useState(
    String(appSettings.autoLogoutMinutes ?? 30)
  );

  useEffect(() => {
    if (isOpen) {
      setNim(profile?.nim ?? '');
      setNama(profile?.nama ?? '');
      setProdi(profile?.prodi ?? '');
      setFakultas(profile?.fakultas ?? '');
      setUtDaerah(profile?.utDaerah ?? '');
      setTargetTotalSks(String(appSettings.targetTotalSks || 144));
      setAutoLogoutMinutes(String(appSettings.autoLogoutMinutes ?? 30));
    }
  }, [isOpen, profile, appSettings]);

  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmNewPass, setConfirmNewPass] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingImport, setPendingImport] = useState<FullBackupPayload | null>(
    null
  );
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  if (!isOpen) return null;

  const handleSaveProfileAndPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');
    if (!nim.trim() || !nama.trim() || !prodi.trim()) {
      setErrorMsg('NIM, Nama, dan Program Studi wajib diisi.');
      return;
    }
    const sksTargetNum = parseInt(targetTotalSks, 10);
    await onSaveProfile({
      nim: nim.trim(),
      nama: nama.trim(),
      prodi: prodi.trim(),
      fakultas: fakultas.trim(),
      utDaerah: utDaerah.trim(),
      updatedAt: new Date().toISOString(),
    });
    await onSaveSettings({
      ...appSettings,
      targetTotalSks:
        Number.isFinite(sksTargetNum) && sksTargetNum > 0 ? sksTargetNum : 144,
      autoLogoutMinutes: parseInt(autoLogoutMinutes, 10) || 0,
    });
    setNotice('Profil mahasiswa & preferensi berhasil diperbarui.');
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setNotice('');
    if (!authRecord) return;

    const valid = await verifyPassword(currPass, authRecord);
    if (!valid) {
      setErrorMsg('Password saat ini tidak sesuai.');
      return;
    }
    if (newPass.length < 6) {
      setErrorMsg('Password baru minimal 6 karakter.');
      return;
    }
    if (newPass !== confirmNewPass) {
      setErrorMsg('Konfirmasi password baru tidak cocok.');
      return;
    }
    const updatedAuth = await createPasswordHash(newPass, authRecord.username);
    await onUpdateAuth(updatedAuth);
    setCurrPass('');
    setNewPass('');
    setConfirmNewPass('');
    setNotice('Password lokal berhasil diperbarui.');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg('');
    setNotice('');
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as FullBackupPayload;
      if (!parsed || parsed.appName !== 'UT Academic Simulator') {
        setErrorMsg(
          'File JSON tidak dikenali sebagai backup UT Academic Simulator.'
        );
        return;
      }
      setPendingImport(parsed);
    } catch {
      setErrorMsg('Gagal membaca file JSON. Pastikan format file valid.');
    } finally {
      e.target.value = '';
    }
  };

  const confirmImport = async () => {
    if (!pendingImport) return;
    try {
      await onImportJson(pendingImport);
      setPendingImport(null);
      setNotice('Seluruh data backup berhasil dipulihkan ke IndexedDB.');
    } catch {
      setErrorMsg('Gagal memulihkan data backup.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-xl bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-4 bg-[#0F3D8C] dark:bg-[#07142B] text-white flex items-center justify-between shrink-0">
          <h3 className="font-ut-bold text-base">
            Profil Mahasiswa, Keamanan &amp; Backup Data
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 text-blue-100 hover:text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 pt-3 border-b border-[#E6E8EC] dark:border-[#242428] flex items-center gap-4 text-xs font-ut-bold shrink-0">
          <button
            type="button"
            onClick={() => {
              setTab('profile');
              setNotice('');
              setErrorMsg('');
            }}
            className={`pb-2.5 border-b-2 cursor-pointer flex items-center gap-1.5 ${
              tab === 'profile'
                ? 'border-[#0F3D8C] dark:border-[#FFD100] text-[#0F3D8C] dark:text-[#FFD100]'
                : 'border-transparent text-[#5A6577] dark:text-[#9CA3AF]'
            }`}
          >
            <User className="w-3.5 h-3.5" />
            <span>Identitas &amp; Preferensi</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('backup');
              setNotice('');
              setErrorMsg('');
            }}
            className={`pb-2.5 border-b-2 cursor-pointer flex items-center gap-1.5 ${
              tab === 'backup'
                ? 'border-[#0F3D8C] dark:border-[#FFD100] text-[#0F3D8C] dark:text-[#FFD100]'
                : 'border-transparent text-[#5A6577] dark:text-[#9CA3AF]'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Backup &amp; Restore</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('security');
              setNotice('');
              setErrorMsg('');
            }}
            className={`pb-2.5 border-b-2 cursor-pointer flex items-center gap-1.5 ${
              tab === 'security'
                ? 'border-[#0F3D8C] dark:border-[#FFD100] text-[#0F3D8C] dark:text-[#FFD100]'
                : 'border-transparent text-[#5A6577] dark:text-[#9CA3AF]'
            }`}
          >
            <KeyRound className="w-3.5 h-3.5" />
            <span>Keamanan Akses</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-xs">
              {errorMsg}
            </div>
          )}
          {notice && (
            <div className="p-3 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-xs flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{notice}</span>
            </div>
          )}

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfileAndPrefs} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    NIM
                  </label>
                  <input
                    type="text"
                    value={nim}
                    onChange={(e) => setNim(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Program Studi
                  </label>
                  <input
                    type="text"
                    value={prodi}
                    onChange={(e) => setProdi(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Fakultas
                  </label>
                  <input
                    type="text"
                    value={fakultas}
                    onChange={(e) => setFakultas(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    UT Daerah
                  </label>
                  <input
                    type="text"
                    value={utDaerah}
                    onChange={(e) => setUtDaerah(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Target Total SKS Lulus
                  </label>
                  <input
                    type="number"
                    min="30"
                    max="250"
                    value={targetTotalSks}
                    onChange={(e) => setTargetTotalSks(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-tabular bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Auto-Logout Jika Tidak Aktif
                  </label>
                  <select
                    value={autoLogoutMinutes}
                    onChange={(e) => setAutoLogoutMinutes(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  >
                    <option value="15">15 Menit</option>
                    <option value="30">30 Menit</option>
                    <option value="60">60 Menit</option>
                    <option value="0">Nonaktif</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer"
                >
                  Simpan Profil
                </button>
              </div>
            </form>
          )}

          {tab === 'backup' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-md bg-[#FFF9DB] dark:bg-[#1E1906] border border-[#E8BD00] dark:border-[#5C4900] text-xs text-[#5A4500] dark:text-[#FDE68A] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#7A5C00] dark:text-[#FFD100]" />
                <div>
                  <strong className="font-ut-bold">
                    Peringatan Penyimpanan Lokal:
                  </strong>{' '}
                  Seluruh data tersimpan di IndexedDB browser Anda. Menghapus
                  data situs / cache browser atau berganti perangkat dapat
                  menghapus data lokal. Lakukan ekspor JSON secara berkala.
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <button
                  type="button"
                  onClick={onExportJson}
                  className="p-4 rounded-md border border-[#C5D4EC] dark:border-[#253B63] bg-[#EEF3FA] dark:bg-[#11192A] hover:bg-[#E1EAF8] dark:hover:bg-[#172238] text-left cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2 font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                    <Download className="w-4 h-4" />
                    <span>Ekspor Backup JSON</span>
                  </div>
                  <p className="text-xs text-[#4B5565] dark:text-[#D1D5DB]">
                    Unduh seluruh data mata kuliah, nilai, LKAM, dan skenario
                    simulasi dalam satu file JSON.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-4 rounded-md border border-[#D6DAE2] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417] hover:bg-[#ECEEF2] dark:hover:bg-[#1C1C21] text-left cursor-pointer space-y-1"
                >
                  <div className="flex items-center gap-2 font-ut-bold text-sm text-[#111827] dark:text-white">
                    <Upload className="w-4 h-4 text-[#0F3D8C] dark:text-[#FFD100]" />
                    <span>Impor / Pulihkan JSON</span>
                  </div>
                  <p className="text-xs text-[#4B5565] dark:text-[#D1D5DB]">
                    Muat kembali cadangan JSON yang pernah diekspor sebelumnya.
                  </p>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              {pendingImport && (
                <div className="p-4 rounded-md border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 space-y-3">
                  <p className="text-xs font-ut-bold text-amber-900 dark:text-amber-200">
                    Konfirmasi Penimpaan Data: File backup diekspor pada{' '}
                    {new Date(pendingImport.exportedAt).toLocaleString('id-ID')}{' '}
                    ({pendingImport.courses.length} mata kuliah,{' '}
                    {pendingImport.grades.length} nilai). Data saat ini akan
                    digantikan oleh isi file backup. Lanjutkan?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={confirmImport}
                      className="px-3.5 py-1.5 text-xs font-ut-bold bg-[#0F3D8C] text-white rounded cursor-pointer"
                    >
                      Ya, Pulihkan Data
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingImport(null)}
                      className="px-3.5 py-1.5 text-xs bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] text-[#374151] dark:text-[#E5E7EB] rounded cursor-pointer"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'security' && (
            <form onSubmit={handlePasswordChange} className="space-y-4">
              <p className="text-xs text-[#5A6577] dark:text-[#9CA3AF]">
                Username aktif:{' '}
                <strong className="font-data-mono text-[#0F3D8C] dark:text-[#FFD100]">
                  {authRecord?.username}
                </strong>
              </p>
              <div>
                <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                  Password Saat Ini
                </label>
                <input
                  type="password"
                  value={currPass}
                  onChange={(e) => setCurrPass(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Password Baru
                  </label>
                  <input
                    type="password"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-ut-bold text-[#374151] dark:text-[#D1D5DB] mb-1">
                    Konfirmasi Password Baru
                  </label>
                  <input
                    type="password"
                    value={confirmNewPass}
                    onChange={(e) => setConfirmNewPass(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] border border-[#D6DAE2] dark:border-[#2C2C32] rounded-md"
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md cursor-pointer"
                >
                  Perbarui Password
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
