import {
  HALF_YEARS,
  type AppData,
  type GradeEntry,
  type GradeGroup,
  type HalfYear,
  type Subject,
} from '../types';

export const EXAM_GROUP_ID = 'g-klausur';

/** Klausuren zählen 40 % der Halbjahresnote, im Fach Sport 20 % (RdErl. Leistungsbewertung Nr. 4.1.10). */
export function isSportSubject(subject: Pick<Subject, 'id' | 'name'> | undefined): boolean {
  if (!subject) return false;
  return subject.id === 's-sport' || /^sport\b/i.test(subject.name.trim());
}

export function examShareForSubject(subject: Pick<Subject, 'id' | 'name'> | undefined): number {
  return isSportSubject(subject) ? 0.2 : 0.4;
}

export type Tone = 'great' | 'good' | 'mid' | 'low' | 'warn' | 'fail';

export interface GradeInfo {
  points: number;
  label: string;
  word: string;
  value: number;
  tone: Tone;
}

/** 15-Punkte-Skala der gymnasialen Oberstufe (KMK / Sachsen-Anhalt). */
export const GRADE_INFOS: GradeInfo[] = [
  { points: 15, label: '1+', word: 'sehr gut', value: 0.7, tone: 'great' },
  { points: 14, label: '1', word: 'sehr gut', value: 1.0, tone: 'great' },
  { points: 13, label: '1−', word: 'sehr gut', value: 1.3, tone: 'great' },
  { points: 12, label: '2+', word: 'gut', value: 1.7, tone: 'good' },
  { points: 11, label: '2', word: 'gut', value: 2.0, tone: 'good' },
  { points: 10, label: '2−', word: 'gut', value: 2.3, tone: 'good' },
  { points: 9, label: '3+', word: 'befriedigend', value: 2.7, tone: 'mid' },
  { points: 8, label: '3', word: 'befriedigend', value: 3.0, tone: 'mid' },
  { points: 7, label: '3−', word: 'befriedigend', value: 3.3, tone: 'mid' },
  { points: 6, label: '4+', word: 'ausreichend', value: 3.7, tone: 'low' },
  { points: 5, label: '4', word: 'ausreichend', value: 4.0, tone: 'low' },
  { points: 4, label: '4−', word: 'ausreichend', value: 4.3, tone: 'low' },
  { points: 3, label: '5+', word: 'mangelhaft', value: 4.7, tone: 'warn' },
  { points: 2, label: '5', word: 'mangelhaft', value: 5.0, tone: 'warn' },
  { points: 1, label: '5−', word: 'mangelhaft', value: 5.3, tone: 'warn' },
  { points: 0, label: '6', word: 'ungenügend', value: 6.0, tone: 'fail' },
];

export const POINT_OPTIONS_DESC = GRADE_INFOS.map((info) => info.points);

export function clampPoints(points: number): number {
  return Math.max(0, Math.min(15, Math.round(points)));
}

export function gradeInfo(points: number): GradeInfo {
  const p = clampPoints(points);
  return GRADE_INFOS.find((info) => info.points === p) ?? GRADE_INFOS[GRADE_INFOS.length - 1];
}

export function toneForPoints(points: number): Tone {
  return gradeInfo(points).tone;
}

export function roundHalfUp(value: number): number {
  return Math.floor(value + 0.5 + 1e-9);
}

export function formatNumber(value: number, decimals = 1): string {
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatPoints(value: number, decimals = 1): string {
  return formatNumber(value, decimals);
}

export function formatGrade(value: number): string {
  return formatNumber(value, 1);
}

/**
 * Rechnerische Note (1,0–6,0) zu einem Punktwert (0–15) bzw. einem
 * Punktdurchschnitt. Die Formel entspricht der Notentabelle der Oberstufe:
 * 14 P → 1,0 · 13 P → 1,3 · 12 P → 1,7 · 0 P → 6,0.
 */
export function gradeNumberForPoints(points: number): number {
  if (points <= 0) return 6.0;
  const raw = 17 / 3 - points / 3;
  const clamped = Math.max(0.7, Math.min(6.0, raw));
  return Math.round((clamped + Number.EPSILON) * 10) / 10;
}

export function getGroupMap(groups: GradeGroup[]): Map<string, GradeGroup> {
  return new Map(groups.map((group) => [group.id, group]));
}

export function entryGroupWeight(entry: GradeEntry, groups: Map<string, GradeGroup>): number {
  const group = groups.get(entry.groupId);
  return Math.max(0.1, group?.weight ?? 1);
}

export function effectiveWeight(entry: GradeEntry, groups: Map<string, GradeGroup>): number {
  return Math.max(0.1, entry.weight) * entryGroupWeight(entry, groups);
}

export function weightedAverage(entries: GradeEntry[], groups: GradeGroup[]): number | null {
  if (entries.length === 0) return null;
  const groupMap = getGroupMap(groups);
  let sum = 0;
  let weight = 0;
  for (const entry of entries) {
    const w = effectiveWeight(entry, groupMap);
    sum += entry.points * w;
    weight += w;
  }
  return weight > 0 ? sum / weight : null;
}

export interface SubjectHalfYearStats {
  entries: GradeEntry[];
  average: number | null;
  coursePoint: number | null;
  grade: number | null;
  count: number;
}

export function getSubjectHalfYearStats(
  data: Pick<AppData, 'grades' | 'groups' | 'subjects'>,
  subjectId: string,
  halfYear: HalfYear,
): SubjectHalfYearStats {
  const entries = data.grades.filter(
    (entry) => entry.subjectId === subjectId && entry.halfYear === halfYear,
  );
  let average: number | null = null;
  if (entries.length > 0) {
    const examEntries = entries.filter((entry) => entry.groupId === EXAM_GROUP_ID);
    const otherEntries = entries.filter((entry) => entry.groupId !== EXAM_GROUP_ID);
    if (examEntries.length > 0 && otherEntries.length > 0) {
      const examAverage = weightedAverage(examEntries, data.groups) ?? 0;
      const otherAverage = weightedAverage(otherEntries, data.groups) ?? 0;
      const share = examShareForSubject(data.subjects.find((subject) => subject.id === subjectId));
      average = examAverage * share + otherAverage * (1 - share);
    } else {
      average = weightedAverage(entries, data.groups);
    }
  }
  const coursePoint = average === null ? null : clampPoints(roundHalfUp(average));
  return {
    entries,
    average,
    coursePoint,
    grade: coursePoint === null ? null : gradeNumberForPoints(coursePoint),
    count: entries.length,
  };
}

export interface SubjectSummary {
  averageOfCourses: number | null;
  totalEntries: number;
  perHalfYear: Record<HalfYear, SubjectHalfYearStats>;
}

/** Kennzahlen eines Fachs über alle vier Halbjahre. */
export function getSubjectSummary(
  data: Pick<AppData, 'grades' | 'groups' | 'subjects'>,
  subjectId: string,
): SubjectSummary {
  const perHalfYear = {} as Record<HalfYear, SubjectHalfYearStats>;
  const coursePoints: number[] = [];
  let totalEntries = 0;
  for (const halfYear of HALF_YEARS) {
    const stats = getSubjectHalfYearStats(data, subjectId, halfYear);
    perHalfYear[halfYear] = stats;
    totalEntries += stats.count;
    if (stats.coursePoint !== null) coursePoints.push(stats.coursePoint);
  }
  return {
    averageOfCourses:
      coursePoints.length > 0
        ? coursePoints.reduce((sum, value) => sum + value, 0) / coursePoints.length
        : null,
    totalEntries,
    perHalfYear,
  };
}

/** Durchschnitt der Fachdurchschnitte eines Halbjahres (0–15). */
export function getHalfYearAverage(
  data: Pick<AppData, 'grades' | 'groups' | 'subjects'>,
  halfYear: HalfYear,
): number | null {
  const averages: number[] = [];
  for (const subject of data.subjects) {
    const stats = getSubjectHalfYearStats(data, subject.id, halfYear);
    if (stats.average !== null) averages.push(stats.average);
  }
  if (averages.length === 0) return null;
  return averages.reduce((sum, value) => sum + value, 0) / averages.length;
}

export function getHalfYearTrend(
  data: Pick<AppData, 'grades' | 'groups' | 'subjects'>,
): Array<{ halfYear: HalfYear; average: number | null }> {
  return HALF_YEARS.map((halfYear) => ({
    halfYear,
    average: getHalfYearAverage(data, halfYear),
  }));
}

export function formatDateDE(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length !== 3) return iso;
  return `${parts[2]}.${parts[1]}.${parts[0]}`;
}

export function todayISO(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
