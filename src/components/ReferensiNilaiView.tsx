import React, { useMemo, useState } from 'react';
import { CheckCircle2, RotateCcw, Save } from 'lucide-react';
import {
  Difficulty,
  LetterGrade,
  ReferenceConfig,
} from '../types/academic';
import {
  DEFAULT_REFERENCE_CONFIG,
  runGradeBoundaryTests,
} from '../utils/academicEngine';

interface ReferensiNilaiViewProps {
  refConfig: ReferenceConfig;
  onSaveConfig: (config: ReferenceConfig) => Promise<void>;
}

export const ReferensiNilaiView: React.FC<ReferensiNilaiViewProps> = ({
  refConfig,
  onSaveConfig,
}) => {
  const [draft, setDraft] = useState<ReferenceConfig>(() =>
    JSON.parse(JSON.stringify(refConfig))
  );
  const [savedNotice, setSavedNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const boundaryTests = useMemo(() => runGradeBoundaryTests(draft), [draft]);
  const allBoundariesPass = boundaryTests.every((t) => t.passed);

  const handleGradePointChange = (letter: LetterGrade, val: string) => {
    const num = parseFloat(val);
    setDraft((prev) => ({
      ...prev,
      gradePoints: prev.gradePoints.map((gp) =>
        gp.letter === letter ? { ...gp, point: Number.isNaN(num) ? 0 : num } : gp
      ),
    }));
  };

  const handleThresholdChange = (
    diff: Difficulty,
    letter: LetterGrade,
    val: string
  ) => {
    const num = parseFloat(val);
    setDraft((prev) => ({
      ...prev,
      difficultyThresholds: {
        ...prev.difficultyThresholds,
        [diff]: prev.difficultyThresholds[diff].map((rule) =>
          rule.letter === letter
            ? { ...rule, minScore: Number.isNaN(num) ? 0 : num }
            : rule
        ),
      },
    }));
  };

  const handleWeightChange = (
    type: 'non-practical' | 'practical',
    field: 'tutonWeight' | 'uasWeight',
    val: string
  ) => {
    const num = parseFloat(val);
    const clean = Number.isNaN(num) ? 0 : Math.max(0, Math.min(100, num));
    const otherField = field === 'tutonWeight' ? 'uasWeight' : 'tutonWeight';
    setDraft((prev) => ({
      ...prev,
      weightings: {
        ...prev.weightings,
        [type]: {
          [field]: clean,
          [otherField]: Math.max(0, 100 - clean),
        },
      },
    }));
  };

  const handleSave = async () => {
    setErrorMsg('');
    setSavedNotice('');

    const npSum =
      draft.weightings['non-practical'].tutonWeight +
      draft.weightings['non-practical'].uasWeight;
    const prSum =
      draft.weightings.practical.tutonWeight +
      draft.weightings.practical.uasWeight;

    if (Math.abs(npSum - 100) > 0.01 || Math.abs(prSum - 100) > 0.01) {
      setErrorMsg(
        'Jumlah bobot Tuton + UAS harus tepat 100% untuk setiap jenis mata kuliah.'
      );
      return;
    }

    const diffs: Difficulty[] = ['easy', 'medium', 'hard'];
    for (const d of diffs) {
      const list = draft.difficultyThresholds[d].filter(
        (r) => r.letter !== 'E'
      );
      for (let i = 0; i < list.length - 1; i++) {
        if (list[i].minScore <= list[i + 1].minScore) {
          setErrorMsg(
            `Ambang batas skor minimum pada kategori ${d.toUpperCase()} harus berurutan menurun dari A hingga D.`
          );
          return;
        }
      }
    }

    await onSaveConfig(draft);
    setSavedNotice('Tabel referensi nilai berhasil disimpan ke IndexedDB.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const handleResetDefaults = async () => {
    const fresh = JSON.parse(
      JSON.stringify(DEFAULT_REFERENCE_CONFIG)
    ) as ReferenceConfig;
    setDraft(fresh);
    setErrorMsg('');
    await onSaveConfig(fresh);
    setSavedNotice('Referensi dikembalikan ke standar resmi awal.');
    setTimeout(() => setSavedNotice(''), 3000);
  };

  const difficultyMeta: { key: Difficulty; title: string; subtitle: string }[] =
    [
      {
        key: 'easy',
        title: 'Easy / Mudah',
        subtitle: 'Batas minimum tertinggi menentukan nilai huruf.',
      },
      {
        key: 'medium',
        title: 'Medium / Sedang',
        subtitle: 'Standar konversi untuk mata kuliah tingkat menengah.',
      },
      {
        key: 'hard',
        title: 'Hard / Sulit',
        subtitle: 'Standar konversi untuk mata kuliah tingkat kompleksitas tinggi.',
      },
    ];

  return (
    <div className="space-y-6">
      <section className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="font-ut-bold text-xl text-[#0F3D8C] dark:text-[#7EB0FF]">
            Referensi Konversi &amp; Pembobotan Nilai
          </h2>
          <p className="font-ut-light text-sm text-[#4B5565] dark:text-[#9CA3AF] mt-1">
            Seluruh aturan konversi bobot mutu, batas skor menurut tingkat
            kesulitan, dan persentase Tuton/UAS dapat disesuaikan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="px-3.5 py-2 text-xs font-ut-bold bg-white dark:bg-[#141417] border border-[#D6DAE2] dark:border-[#2C2C32] hover:bg-[#F5F6F8] dark:hover:bg-[#1E1E24] text-[#374151] dark:text-[#E5E7EB] rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Standar</span>
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-2 text-xs font-ut-bold bg-[#0F3D8C] hover:bg-[#0B2E6B] text-white rounded-md transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#FFD100]" />
            <span>Simpan Referensi</span>
          </button>
        </div>
      </section>

      {errorMsg && (
        <div className="px-4 py-3 rounded-md bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 text-sm">
          {errorMsg}
        </div>
      )}
      {savedNotice && (
        <div className="px-4 py-3 rounded-md bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-200 text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* A. Grade Point Conversion */}
        <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
            <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
              A. Konversi Nilai Huruf ke Bobot Mutu (Grade Point)
            </h3>
          </div>
          <div className="p-4">
            <table className="w-full text-sm">
              <thead className="border-b border-[#D6DAE2] dark:border-[#242428] text-xs font-ut-bold text-[#4B5565] dark:text-[#D1D5DB]">
                <tr>
                  <th className="py-2 px-3 text-left">Nilai Huruf</th>
                  <th className="py-2 px-3 text-right">Bobot Mutu (Skala 4.00)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#242428]">
                {draft.gradePoints.map((gp) => (
                  <tr key={gp.letter}>
                    <td className="py-2 px-3 font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                      {gp.letter}
                    </td>
                    <td className="py-2 px-3 text-right">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="4"
                        aria-label={`Bobot untuk nilai ${gp.letter}`}
                        value={gp.point}
                        onChange={(e) =>
                          handleGradePointChange(gp.letter, e.target.value)
                        }
                        className="w-24 px-2.5 py-1 text-right font-data-mono text-sm border border-[#D6DAE2] dark:border-[#2C2C32] rounded bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* C. Final Grade Weighting & Explanation */}
        <div className="space-y-6">
          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#F5F6F8] dark:bg-[#141417]">
              <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                C. Pembobotan Nilai Akhir (Tuton &amp; UAS)
              </h3>
            </div>
            <div className="p-4">
              <table className="w-full text-sm">
                <thead className="border-b border-[#D6DAE2] dark:border-[#242428] text-xs font-ut-bold text-[#4B5565] dark:text-[#D1D5DB]">
                  <tr>
                    <th className="py-2 px-3 text-left">Jenis Mata Kuliah</th>
                    <th className="py-2 px-3 text-right">Bobot Tuton (%)</th>
                    <th className="py-2 px-3 text-right">Bobot UAS (%)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#242428]">
                  <tr>
                    <td className="py-2.5 px-3 font-ut-bold text-[#111827] dark:text-[#F3F4F6]">
                      Non-Praktik
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        aria-label="Bobot Tuton Non-Praktik"
                        value={draft.weightings['non-practical'].tutonWeight}
                        onChange={(e) =>
                          handleWeightChange(
                            'non-practical',
                            'tutonWeight',
                            e.target.value
                          )
                        }
                        className="w-20 px-2.5 py-1 text-right font-data-mono text-sm border border-[#D6DAE2] dark:border-[#2C2C32] bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] rounded focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        aria-label="Bobot UAS Non-Praktik"
                        value={draft.weightings['non-practical'].uasWeight}
                        onChange={(e) =>
                          handleWeightChange(
                            'non-practical',
                            'uasWeight',
                            e.target.value
                          )
                        }
                        className="w-20 px-2.5 py-1 text-right font-data-mono text-sm border border-[#D6DAE2] dark:border-[#2C2C32] bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] rounded focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                      />
                    </td>
                  </tr>
                  <tr>
                    <td className="py-2.5 px-3 font-ut-bold text-[#111827] dark:text-[#F3F4F6]">
                      Praktik
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        aria-label="Bobot Tuton Praktik"
                        value={draft.weightings.practical.tutonWeight}
                        onChange={(e) =>
                          handleWeightChange(
                            'practical',
                            'tutonWeight',
                            e.target.value
                          )
                        }
                        className="w-20 px-2.5 py-1 text-right font-data-mono text-sm border border-[#D6DAE2] dark:border-[#2C2C32] bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] rounded focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                      />
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <input
                        type="number"
                        min="0"
                        max="100"
                        aria-label="Bobot UAS Praktik"
                        value={draft.weightings.practical.uasWeight}
                        onChange={(e) =>
                          handleWeightChange(
                            'practical',
                            'uasWeight',
                            e.target.value
                          )
                        }
                        className="w-20 px-2.5 py-1 text-right font-data-mono text-sm border border-[#D6DAE2] dark:border-[#2C2C32] bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] rounded focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                      />
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg p-5 space-y-2.5">
            <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
              Mekanisme Perhitungan Nilai &amp; IPK
            </h3>
            <ol className="text-xs text-[#4B5565] dark:text-[#D1D5DB] space-y-1.5 list-decimal list-inside">
              <li>
                <strong className="text-[#111827] dark:text-white">
                  Nilai Akhir (NA):
                </strong>{' '}
                Dihitung dari kombinasi tertimbang Tuton dan UAS sesuai jenis
                mata kuliah.
              </li>
              <li>
                <strong className="text-[#111827] dark:text-white">
                  Konversi Huruf:
                </strong>{' '}
                NA dicocokkan terhadap ambang batas minimum tertinggi pada
                kategori kesulitan mata kuliah (Mudah, Sedang, atau Sulit).
              </li>
              <li>
                <strong className="text-[#111827] dark:text-white">Mutu:</strong>{' '}
                <span className="font-data-mono">Mutu = SKS × Bobot Nilai</span>.
              </li>
              <li>
                <strong className="text-[#111827] dark:text-white">
                  IPS &amp; IPK:
                </strong>{' '}
                <span className="font-data-mono">
                  IPS = Total Mutu Semester / Total SKS Semester
                </span>
                ; mata kuliah belum lengkap tidak dihitung ke IPS/IPK.
              </li>
            </ol>
            <div className="pt-2 border-t border-[#E6E8EC] dark:border-[#242428] text-xs flex items-center justify-between">
              <span className="text-[#5A6577] dark:text-[#9CA3AF]">
                Verifikasi batas skor minimum (24 titik batas):
              </span>
              <span
                className={`font-ut-bold ${
                  allBoundariesPass
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-700 dark:text-red-400'
                }`}
              >
                {allBoundariesPass
                  ? 'Semua 24 Batas Valid'
                  : 'Periksa Urutan Ambang Batas'}
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {difficultyMeta.map((diff) => {
          const rules = draft.difficultyThresholds[diff.key];
          const dRule = rules.find((r) => r.letter === 'D');
          return (
            <div
              key={diff.key}
              className="bg-white dark:bg-[#0B0B0C] border border-[#D6DAE2] dark:border-[#242428] rounded-lg overflow-hidden"
            >
              <div className="px-4 py-3.5 border-b border-[#E6E8EC] dark:border-[#242428] bg-[#EEF3FA] dark:bg-[#11192A]">
                <h3 className="font-ut-bold text-sm text-[#0F3D8C] dark:text-[#7EB0FF]">
                  B. Kesulitan: {diff.title}
                </h3>
                <p className="text-xs font-ut-light text-[#4B5565] dark:text-[#9CA3AF] mt-0.5">
                  {diff.subtitle}
                </p>
              </div>
              <div className="p-4">
                <table className="w-full text-sm">
                  <thead className="border-b border-[#D6DAE2] dark:border-[#242428] text-xs font-ut-bold text-[#4B5565] dark:text-[#D1D5DB]">
                    <tr>
                      <th className="py-1.5 px-2 text-left">Huruf</th>
                      <th className="py-1.5 px-2 text-right">Skor Minimum</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6E8EC] dark:divide-[#242428]">
                    {rules.map((rule) => (
                      <tr key={rule.letter}>
                        <td className="py-1.5 px-2 font-ut-bold text-[#0F3D8C] dark:text-[#7EB0FF]">
                          {rule.letter}
                        </td>
                        <td className="py-1.5 px-2 text-right">
                          {rule.letter === 'E' ? (
                            <span className="text-xs font-data-mono text-[#687385] dark:text-[#9CA3AF]">
                              &lt; {dRule ? dRule.minScore : 30}
                            </span>
                          ) : (
                            <input
                              type="number"
                              step="0.5"
                              min="0"
                              max="100"
                              aria-label={`Skor minimum ${rule.letter} kategori ${diff.title}`}
                              value={rule.minScore}
                              onChange={(e) =>
                                handleThresholdChange(
                                  diff.key,
                                  rule.letter,
                                  e.target.value
                                )
                              }
                              className="w-20 px-2 py-1 text-right font-data-mono text-sm border border-[#D6DAE2] dark:border-[#2C2C32] rounded bg-white dark:bg-[#141417] text-[#111827] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#0F3D8C] dark:focus:ring-[#FFD100]"
                            />
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
