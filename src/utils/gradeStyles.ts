import { CourseStatus, CourseType, Difficulty, LetterGrade } from '../types/academic';

export function getLetterGradeBadgeClass(letter: LetterGrade | null): string {
  if (!letter) {
    return 'bg-[#F3F4F6] text-[#6B7280] dark:bg-[#1C1C21] dark:text-[#9CA3AF]';
  }
  if (letter === 'A' || letter === 'A-') {
    return 'bg-emerald-100 text-emerald-800 border border-emerald-300/80 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/70';
  }
  if (letter === 'B' || letter === 'B-') {
    return 'bg-[#E2ECFC] text-[#0F3D8C] border border-[#B9CEFA] dark:bg-[#132547] dark:text-[#7EB0FF] dark:border-[#294985]';
  }
  if (letter === 'C' || letter === 'C-') {
    return 'bg-[#FFF3BF] text-[#7A5C00] border border-[#EAD062] dark:bg-[#2E2405] dark:text-[#FFD100] dark:border-[#6E5600]';
  }
  return 'bg-red-100 text-red-800 border border-red-300/80 dark:bg-red-950/70 dark:text-red-300 dark:border-red-800/70';
}

export function getPaperLetterGradeBadgeClass(
  letter: LetterGrade | null
): string {
  switch (letter) {
    case 'A':
      return 'bg-emerald-100 text-emerald-800 border border-emerald-300';
    case 'A-':
      return 'bg-green-100 text-green-800 border border-green-300';
    case 'B':
      return 'bg-[#E2ECFC] text-[#0F3D8C] border border-[#93B8F5]';
    case 'B-':
      return 'bg-sky-100 text-sky-800 border border-sky-300';
    case 'C':
      return 'bg-[#FFF3BF] text-[#7A5C00] border border-[#EAD062]';
    case 'C-':
      return 'bg-amber-100 text-amber-800 border border-amber-300';
    case 'D':
      return 'bg-orange-100 text-orange-800 border border-orange-300';
    case 'E':
      return 'bg-red-100 text-red-800 border border-red-300';
    default:
      return 'bg-[#F3F4F6] text-[#6B7280] border border-[#D6DAE2]';
  }
}

export function getDifficultyTextClass(diff: Difficulty): string {
  if (diff === 'easy') {
    return 'text-emerald-700 dark:text-emerald-400 font-ut-bold';
  }
  if (diff === 'medium') {
    return 'text-[#0F3D8C] dark:text-[#7EB0FF] font-ut-bold';
  }
  return 'text-rose-700 dark:text-rose-400 font-ut-bold';
}

export function getCourseTypeTextClass(type: CourseType): string {
  switch (type) {
    case 'practical':
      return 'text-teal-700 dark:text-teal-400 font-ut-bold';
    case 'no-uas':
      return 'text-amber-700 dark:text-[#FFD100] font-ut-bold';
    case 'tap':
      return 'text-[#0F3D8C] dark:text-[#7EB0FF] font-ut-bold';
    default:
      return 'text-[#374151] dark:text-[#D1D5DB]';
  }
}

export function getStatusTextClass(status: CourseStatus): string {
  if (status === 'completed') {
    return 'text-emerald-700 dark:text-emerald-400 font-ut-bold';
  }
  if (status === 'in-progress') {
    return 'text-[#0F3D8C] dark:text-[#7EB0FF] font-ut-bold';
  }
  if (status === 'repeated') {
    return 'text-amber-700 dark:text-[#FFD100] font-ut-bold';
  }
  return 'text-[#5A6577] dark:text-[#9CA3AF]';
}

export function getDeltaTextClass(delta: number): string {
  if (delta > 0.0001) {
    return 'text-emerald-700 dark:text-emerald-400';
  }
  if (delta < -0.0001) {
    return 'text-red-700 dark:text-red-400';
  }
  return 'text-[#5A6577] dark:text-[#9CA3AF]';
}
