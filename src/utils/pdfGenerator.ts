import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  LetterGrade,
  ReferenceConfig,
  StudentProfile,
} from '../types/academic';
import {
  EffectiveGradeItem,
  formatGpa,
  formatScore,
} from './academicEngine';

export const UT_LOGO_URL =
  '/assets/aistudio/Universitas_Terbuka__UT__Logo_-_Colored_-_1290x1024_-_zonalogo.com_52c72972.png';

async function loadLogoDataUrl(): Promise<{
  dataUrl: string;
  width: number;
  height: number;
} | null> {
  try {
    const response = await fetch(UT_LOGO_URL);
    if (!response.ok) return null;
    const blob = await response.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const dataUrl = reader.result as string;
        const img = new Image();
        img.onload = () => {
          resolve({
            dataUrl,
            width: img.naturalWidth || 1290,
            height: img.naturalHeight || 1024,
          });
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
      };
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

function formatIndonesianDate(date: Date): string {
  const months = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
  ];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

export interface PdfDownloadOptions {
  profile: StudentProfile | null;
  items: EffectiveGradeItem[];
  semester?: number;
  ips?: number;
  ipk: number;
  totalSks: number;
  totalMutu: number;
  refConfig?: ReferenceConfig;
}

function addDocumentHeader(
  doc: jsPDF,
  logo: { dataUrl: string; width: number; height: number } | null,
  title: string,
  subtitle: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Official UT Blue top rule + UT Yellow accent line
  doc.setFillColor(15, 61, 140); // Pantone Reflex Blue C approximation
  doc.rect(0, 0, pageWidth, 6, 'F');
  doc.setFillColor(255, 209, 0); // Pantone 109 C approximation
  doc.rect(0, 6, pageWidth, 1.8, 'F');

  let textStartX = 16;
  if (logo) {
    // Preserve exact aspect ratio 1290:1024
    const logoH = 17;
    const logoW = (logo.width / logo.height) * logoH;
    doc.addImage(logo.dataUrl, 'PNG', 16, 13, logoW, logoH);
    textStartX = 16 + logoW + 6;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 61, 140);
  doc.text('UNIVERSITAS TERBUKA', textStartX, 19);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text(title, textStartX, 25);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 101, 119);
  doc.text(subtitle, textStartX, 30);

  // Subtle horizontal divider
  doc.setDrawColor(214, 218, 226);
  doc.setLineWidth(0.4);
  doc.line(16, 34, pageWidth - 16, 34);

  return 41;
}

function addStudentIdentityBlock(
  doc: jsPDF,
  startY: number,
  profile: StudentProfile | null,
  extraLabel: string,
  extraValue: string
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const boxWidth = pageWidth - 32;

  // Clean subtle tinted identity box
  doc.setFillColor(246, 248, 251);
  doc.setDrawColor(214, 218, 226);
  doc.setLineWidth(0.3);
  doc.roundedRect(16, startY, boxWidth, 27, 2, 2, 'FD');

  const col1LabelX = 21;
  const col1ColonX = 46;
  const col1ValX = 49;

  const col2LabelX = pageWidth / 2 + 4;
  const col2ColonX = pageWidth / 2 + 27;
  const col2ValX = pageWidth / 2 + 30;

  const rowsLeft = [
    ['NIM', profile?.nim || '-'],
    ['Nama', profile?.nama || '-'],
    ['Program Studi', profile?.prodi || '-'],
  ];

  const rowsRight = [
    ['Fakultas', profile?.fakultas || '-'],
    ['UT Daerah', profile?.utDaerah || '-'],
    [extraLabel, extraValue],
  ];

  doc.setFontSize(9);
  rowsLeft.forEach(([label, val], idx) => {
    const y = startY + 7 + idx * 7;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(75, 85, 101);
    doc.text(label, col1LabelX, y);
    doc.text(':', col1ColonX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 24, 39);
    doc.text(String(val).slice(0, 38), col1ValX, y);
  });

  rowsRight.forEach(([label, val], idx) => {
    const y = startY + 7 + idx * 7;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(75, 85, 101);
    doc.text(label, col2LabelX, y);
    doc.text(':', col2ColonX, y);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(17, 24, 39);
    doc.text(String(val).slice(0, 38), col2ValX, y);
  });

  return startY + 34;
}

function addStudentSignatureBlock(
  doc: jsPDF,
  afterTableY: number,
  profile: StudentProfile | null
): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Ensure signature doesn't clip at bottom of page
  let sigY = afterTableY + 12;
  if (sigY + 36 > pageHeight - 14) {
    doc.addPage();
    sigY = 24;
  }

  const sigX = pageWidth - 76;
  const city = profile?.utDaerah
    ? profile.utDaerah.replace(/^UT\s+/i, '').replace(/^UPBJJ-UT\s+/i, '')
    : 'Indonesia';
  const dateStr = formatIndonesianDate(new Date());

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(55, 65, 81);
  doc.text(`${city}, ${dateStr}`, sigX, sigY);
  doc.text('Mahasiswa,', sigX, sigY + 5.5);

  // Clean signature line
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.35);
  doc.line(sigX, sigY + 25, sigX + 56, sigY + 25);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(17, 24, 39);
  doc.text(profile?.nama || 'Nama Mahasiswa', sigX, sigY + 30);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(75, 85, 101);
  doc.text(`NIM. ${profile?.nim || '-'}`, sigX, sigY + 35);
}

export async function downloadKhsPdf(options: PdfDownloadOptions): Promise<void> {
  const { profile, items, semester = 1, ips = 0, totalSks, totalMutu } = options;
  const logo = await loadLogoDataUrl();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const afterHeaderY = addDocumentHeader(
    doc,
    logo,
    'KARTU HASIL STUDI (KHS)',
    `Rekapitulasi Hasil Studi Semester ${semester}`
  );

  const afterIdentityY = addStudentIdentityBlock(
    doc,
    afterHeaderY,
    profile,
    'Semester',
    `Semester ${semester}`
  );

  const tableRows = items.map((item, idx) => [
    String(idx + 1),
    item.record.code,
    item.record.name,
    String(item.record.sks),
    formatScore(item.na),
    item.letter,
    formatGpa(item.point),
    formatGpa(item.mutu),
  ]);

  autoTable(doc, {
    startY: afterIdentityY,
    margin: { left: 16, right: 16 },
    head: [
      ['No', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'NA', 'Nilai', 'Bobot', 'Mutu'],
    ],
    body:
      tableRows.length > 0
        ? tableRows
        : [['-', '-', `Belum ada nilai lengkap untuk Semester ${semester}`, '-', '-', '-', '-', '-']],
    foot: [
      [
        '',
        '',
        `Total Semester ${semester}  (IPS: ${formatGpa(ips)})`,
        String(totalSks),
        '',
        '',
        '',
        formatGpa(totalMutu),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.6,
      textColor: [17, 24, 39],
      lineColor: [214, 218, 226],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [15, 61, 140],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: [238, 243, 250],
      textColor: [15, 61, 140],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left', cellWidth: 24 },
      2: { halign: 'left' },
      3: { halign: 'center', cellWidth: 13 },
      4: { halign: 'right', cellWidth: 15 },
      5: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 16 },
      7: { halign: 'right', cellWidth: 18 },
    },
    alternateRowStyles: {
      fillColor: [250, 251, 253],
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY ?? afterIdentityY + 40;

  addStudentSignatureBlock(doc, finalY, profile);

  const safeNim = (profile?.nim || 'Mahasiswa').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`KHS_Semester_${semester}_${safeNim}.pdf`);
}

export async function downloadTranskripPdf(
  options: PdfDownloadOptions
): Promise<void> {
  const { profile, items, ipk, totalSks, totalMutu } = options;
  const logo = await loadLogoDataUrl();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const afterHeaderY = addDocumentHeader(
    doc,
    logo,
    'TRANSKRIP NILAI AKADEMIK',
    'Daftar Prestasi Akademik Kumulatif Mahasiswa'
  );

  const afterIdentityY = addStudentIdentityBlock(
    doc,
    afterHeaderY,
    profile,
    'IPK Kumulatif',
    `${formatGpa(ipk)} (${totalSks} SKS)`
  );

  const sortedItems = [...items].sort((a, b) => {
    if (a.record.semester !== b.record.semester) {
      return a.record.semester - b.record.semester;
    }
    return a.record.code.localeCompare(b.record.code);
  });

  const tableRows = sortedItems.map((item, idx) => [
    String(idx + 1),
    `Smt ${item.record.semester}`,
    item.record.code,
    item.record.name,
    String(item.record.sks),
    item.letter as LetterGrade,
    formatGpa(item.point),
    formatGpa(item.mutu),
  ]);

  autoTable(doc, {
    startY: afterIdentityY,
    margin: { left: 16, right: 16 },
    head: [
      ['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu'],
    ],
    body:
      tableRows.length > 0
        ? tableRows
        : [['-', '-', '-', 'Belum ada data nilai lengkap.', '-', '-', '-', '-']],
    foot: [
      [
        '',
        '',
        '',
        `Total Kumulatif  (IPK: ${formatGpa(ipk)})`,
        String(totalSks),
        '',
        '',
        formatGpa(totalMutu),
      ],
    ],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.2,
      cellPadding: 2.4,
      textColor: [17, 24, 39],
      lineColor: [214, 218, 226],
      lineWidth: 0.25,
    },
    headStyles: {
      fillColor: [15, 61, 140],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      halign: 'center',
    },
    footStyles: {
      fillColor: [238, 243, 250],
      textColor: [15, 61, 140],
      fontStyle: 'bold',
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', cellWidth: 14 },
      2: { halign: 'left', cellWidth: 23 },
      3: { halign: 'left' },
      4: { halign: 'center', cellWidth: 12 },
      5: { halign: 'center', cellWidth: 14, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 15 },
      7: { halign: 'right', cellWidth: 17 },
    },
    alternateRowStyles: {
      fillColor: [250, 251, 253],
    },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY ?? afterIdentityY + 40;

  addStudentSignatureBlock(doc, finalY, profile);

  const safeNim = (profile?.nim || 'Mahasiswa').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Transkrip_Akademik_${safeNim}.pdf`);
}
