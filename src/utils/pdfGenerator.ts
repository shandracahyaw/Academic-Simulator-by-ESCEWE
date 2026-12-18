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
  formatSemesterAcademicYear,
} from './academicEngine';

export const UT_LOGO_URL =
  '/assets/aistudio/Universitas_Terbuka__UT__Logo_-_Colored_-_1290x1024_-_zonalogo.com_52c72972.png';

const SIPAS_PROGRAM_TEXT =
  'Program Sistem Paket Semester Non Tatap Muka (SIPAS NON-TTM)';

type RgbTuple = [number, number, number];

function getGradeBadgePalette(letter: string): {
  fill: RgbTuple;
  border: RgbTuple;
  text: RgbTuple;
} | null {
  switch (letter) {
    case 'A':
      return {
        fill: [209, 250, 229],
        border: [110, 231, 183],
        text: [6, 95, 70],
      };
    case 'A-':
      return {
        fill: [220, 252, 231],
        border: [134, 239, 172],
        text: [22, 101, 52],
      };
    case 'B':
      return {
        fill: [226, 236, 252],
        border: [147, 184, 245],
        text: [15, 61, 140],
      };
    case 'B-':
      return {
        fill: [224, 242, 254],
        border: [125, 211, 252],
        text: [7, 89, 133],
      };
    case 'C':
      return {
        fill: [255, 243, 191],
        border: [234, 208, 98],
        text: [122, 92, 0],
      };
    case 'C-':
      return {
        fill: [254, 243, 199],
        border: [252, 211, 77],
        text: [146, 64, 14],
      };
    case 'D':
      return {
        fill: [255, 237, 213],
        border: [253, 186, 116],
        text: [154, 52, 18],
      };
    case 'E':
      return {
        fill: [254, 226, 226],
        border: [252, 165, 165],
        text: [153, 27, 27],
      };
    default:
      return null;
  }
}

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
  doc.setFillColor(15, 61, 140);
  doc.rect(0, 0, pageWidth, 6, 'F');
  doc.setFillColor(255, 209, 0);
  doc.rect(0, 6, pageWidth, 1.8, 'F');

  let textStartX = 16;
  if (logo) {
    const logoH = 18;
    const logoW = (logo.width / logo.height) * logoH;
    doc.addImage(logo.dataUrl, 'PNG', 16, 13, logoW, logoH);
    textStartX = 16 + logoW + 6;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(15, 61, 140);
  doc.text('UNIVERSITAS TERBUKA', textStartX, 18.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(17, 24, 39);
  doc.text(title, textStartX, 24.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(90, 101, 119);
  doc.text(subtitle, textStartX, 29.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(15, 61, 140);
  doc.text(SIPAS_PROGRAM_TEXT, textStartX, 34);

  // Subtle horizontal divider
  doc.setDrawColor(214, 218, 226);
  doc.setLineWidth(0.4);
  doc.line(16, 38, pageWidth - 16, 38);

  return 44;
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

  // Reserve 26mm at bottom for decorative UT triple-wave footer
  let sigY = afterTableY + 12;
  if (sigY + 36 > pageHeight - 26) {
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

function drawFilledWaveLayer(
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  rgb: [number, number, number],
  baseYOffset: number,
  amplitude: number,
  frequency: number,
  phase: number
): void {
  const steps = 64;
  const startY =
    pageHeight - baseYOffset + Math.sin(phase) * amplitude;
  const vectors: [number, number][] = [];

  let prevX = 0;
  let prevY = startY;

  for (let i = 1; i <= steps; i++) {
    const x = (i / steps) * pageWidth;
    const t = (i / steps) * Math.PI * frequency + phase;
    const y = pageHeight - baseYOffset + Math.sin(t) * amplitude;
    vectors.push([x - prevX, y - prevY]);
    prevX = x;
    prevY = y;
  }

  // Close down to bottom-right, across to bottom-left, and back up
  vectors.push([0, pageHeight - prevY]);
  vectors.push([-pageWidth, 0]);
  vectors.push([0, startY - pageHeight]);

  doc.setFillColor(rgb[0], rgb[1], rgb[2]);
  doc.lines(vectors, 0, startY, [1, 1], 'F', true);
}

function addDecorativeWaveFooter(doc: jsPDF): void {
  const pageCount = doc.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    // 1. Official UT Neutral Cool Grey layer (back)
    drawFilledWaveLayer(doc, pageWidth, pageHeight, [214, 218, 226], 16.5, 4.2, 2.1, 0.3);
    // 2. Official UT Pantone 109 C Yellow layer (middle)
    drawFilledWaveLayer(doc, pageWidth, pageHeight, [255, 209, 0], 11.8, 3.6, 2.3, 1.9);
    // 3. Official UT Pantone Reflex Blue C layer (front)
    drawFilledWaveLayer(doc, pageWidth, pageHeight, [15, 61, 140], 7.4, 2.9, 2.0, 3.4);
  }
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
    formatSemesterAcademicYear(semester)
  );

  const sortedItems = [...items].sort(
    (a, b) =>
      a.record.semester - b.record.semester ||
      a.record.code.localeCompare(b.record.code)
  );

  const tableRows = sortedItems.map((item, idx) => [
    String(idx + 1),
    item.record.code,
    item.record.name,
    String(item.record.sks),
    item.letter,
    formatGpa(item.point),
    formatGpa(item.mutu),
  ]);

  autoTable(doc, {
    startY: afterIdentityY,
    margin: { left: 16, right: 16, bottom: 26 },
    head: [
      ['No', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu'],
    ],
    body:
      tableRows.length > 0
        ? tableRows
        : [
            [
              '-',
              '-',
              `Belum ada nilai lengkap untuk Semester ${semester}`,
              '-',
              '-',
              '-',
              '-',
            ],
          ],
    foot: [
      [
        {
          content: `Total Semester ${semester}`,
          colSpan: 3,
          styles: {
            halign: 'left',
            fontSize: 9.5,
            fontStyle: 'bold',
          },
        },
        {
          content: String(totalSks),
          styles: {
            halign: 'center',
            fontSize: 10.5,
            fontStyle: 'bold',
            textColor: [15, 61, 140],
          },
        },
        {
          content: `IPS: ${formatGpa(ips)}`,
          colSpan: 2,
          styles: {
            halign: 'center',
            fontSize: 11,
            fontStyle: 'bold',
            fillColor: [255, 249, 219],
            textColor: [15, 61, 140],
          },
        },
        {
          content: formatGpa(totalMutu),
          styles: {
            halign: 'right',
            fontSize: 10.5,
            fontStyle: 'bold',
            textColor: [15, 61, 140],
          },
        },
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
      cellPadding: 3.2,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left', cellWidth: 25 },
      2: { halign: 'left' },
      3: { halign: 'center', cellWidth: 14 },
      4: { halign: 'center', cellWidth: 16, fontStyle: 'bold' },
      5: { halign: 'right', cellWidth: 17 },
      6: { halign: 'right', cellWidth: 19 },
    },
    alternateRowStyles: {
      fillColor: [250, 251, 253],
    },
    willDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 4) {
        const letter = String(data.cell.raw ?? '').trim();
        if (getGradeBadgePalette(letter)) {
          data.cell.text = [];
        }
      }
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 4) {
        const letter = String(data.cell.raw ?? '').trim();
        const palette = getGradeBadgePalette(letter);
        if (!palette) return;

        const badgeW = 10.5;
        const badgeH = Math.min(data.cell.height - 1.8, 5.4);
        const badgeX = data.cell.x + (data.cell.width - badgeW) / 2;
        const badgeY = data.cell.y + (data.cell.height - badgeH) / 2;

        doc.setFillColor(...palette.fill);
        doc.setDrawColor(...palette.border);
        doc.setLineWidth(0.25);
        doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1, 1, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.2);
        doc.setTextColor(...palette.text);
        doc.text(
          letter,
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2,
          { align: 'center', baseline: 'middle' }
        );
      }
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? afterIdentityY + 40;

  addStudentSignatureBlock(doc, finalY, profile);
  addDecorativeWaveFooter(doc);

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

  const sortedItems = [...items].sort(
    (a, b) =>
      a.record.semester - b.record.semester ||
      a.record.code.localeCompare(b.record.code)
  );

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
    margin: { left: 16, right: 16, bottom: 26 },
    head: [
      ['No', 'Smt', 'Kode MK', 'Nama Mata Kuliah', 'SKS', 'Nilai', 'Bobot', 'Mutu'],
    ],
    body:
      tableRows.length > 0
        ? tableRows
        : [['-', '-', '-', 'Belum ada data nilai lengkap.', '-', '-', '-', '-']],
    foot: [
      [
        {
          content: 'Total Kumulatif',
          colSpan: 4,
          styles: {
            halign: 'left',
            fontSize: 9.5,
            fontStyle: 'bold',
          },
        },
        {
          content: String(totalSks),
          styles: {
            halign: 'center',
            fontSize: 10.5,
            fontStyle: 'bold',
            textColor: [15, 61, 140],
          },
        },
        {
          content: `IPK: ${formatGpa(ipk)}`,
          colSpan: 2,
          styles: {
            halign: 'center',
            fontSize: 11,
            fontStyle: 'bold',
            fillColor: [255, 249, 219],
            textColor: [15, 61, 140],
          },
        },
        {
          content: formatGpa(totalMutu),
          styles: {
            halign: 'right',
            fontSize: 10.5,
            fontStyle: 'bold',
            textColor: [15, 61, 140],
          },
        },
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
      cellPadding: 3.2,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', cellWidth: 14 },
      2: { halign: 'left', cellWidth: 23 },
      3: { halign: 'left' },
      4: { halign: 'center', cellWidth: 12 },
      5: { halign: 'center', cellWidth: 15, fontStyle: 'bold' },
      6: { halign: 'right', cellWidth: 15 },
      7: { halign: 'right', cellWidth: 17 },
    },
    alternateRowStyles: {
      fillColor: [250, 251, 253],
    },
    willDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const letter = String(data.cell.raw ?? '').trim();
        if (getGradeBadgePalette(letter)) {
          data.cell.text = [];
        }
      }
    },
    didDrawCell: (data) => {
      if (data.section === 'body' && data.column.index === 5) {
        const letter = String(data.cell.raw ?? '').trim();
        const palette = getGradeBadgePalette(letter);
        if (!palette) return;

        const badgeW = 10;
        const badgeH = Math.min(data.cell.height - 1.6, 5.2);
        const badgeX = data.cell.x + (data.cell.width - badgeW) / 2;
        const badgeY = data.cell.y + (data.cell.height - badgeH) / 2;

        doc.setFillColor(...palette.fill);
        doc.setDrawColor(...palette.border);
        doc.setLineWidth(0.25);
        doc.roundedRect(badgeX, badgeY, badgeW, badgeH, 1, 1, 'FD');

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.setTextColor(...palette.text);
        doc.text(
          letter,
          data.cell.x + data.cell.width / 2,
          data.cell.y + data.cell.height / 2,
          { align: 'center', baseline: 'middle' }
        );
      }
    },
  });

  const finalY =
    (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable
      ?.finalY ?? afterIdentityY + 40;

  addStudentSignatureBlock(doc, finalY, profile);
  addDecorativeWaveFooter(doc);

  const safeNim = (profile?.nim || 'Mahasiswa').replace(/[^a-zA-Z0-9_-]/g, '_');
  doc.save(`Transkrip_Akademik_${safeNim}.pdf`);
}
