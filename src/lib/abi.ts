import {
  EXAM_META,
  EXAM_ROLES,
  HALF_YEARS,
  type AppData,
  type ExamRole,
  type HalfYear,
  type Subject,
  type WeightMode,
} from '../types';
import { getSubjectHalfYearStats, roundHalfUp } from './grades';

export type AbiLevel = 'ok' | 'warn' | 'fail';

export interface CourseResult {
  key: string;
  subjectId: string;
  halfYear: HalfYear;
  points: number;
}

export interface AbiIssue {
  level: 'warn' | 'fail';
  text: string;
}

export interface BlockIResult {
  mode: 'single' | 'double';
  includedKeys: string[];
  simpleCount: number;
  weightedCount: number;
  /** Gültige Block-I-Punktzahl nach (P ÷ A) × 40; erst ab 36 Ergebnissen gesetzt. */
  points: number | null;
  /** Tatsächlich eingebrachte Punkte der aktuellen Auswahl, auch unter 36 Ergebnissen. */
  earnedPoints: number;
  underCount: number;
  underLimit: number;
  zeroCount: number;
  availableCount: number;
  excludedCount: number;
  status: AbiLevel;
  valid: boolean;
  issues: AbiIssue[];
}

export interface BlockIIResult {
  total: number;
  max: number;
  complete: boolean;
  status: AbiLevel;
  valid: boolean;
  countFive: number;
  eAFive: boolean;
  distinct: boolean;
  missing: number;
  issues: AbiIssue[];
}

export interface AbiCheck {
  id: string;
  label: string;
  detail: string;
  status: AbiLevel;
}

export interface TargetPlan {
  grade: number;
  requiredTotal: number;
  missing: number;
  buffer: number;
  /** Punktzahl der Wunschnote erreicht (unabhängig vom Bestehen). */
  achieved: boolean;
  /** Gültige Block-I-Punktzahl vorhanden; Prüfungsplanung ist aussagekräftig. */
  blockIReady: boolean;
  neededBlockII: number;
  blockIIPoints: number;
  neededExamSum: number;
  neededExamAverage: number;
  openExams: number;
  reachable: boolean;
}

export interface AbiPlan {
  available: Map<string, CourseResult>;
  includedKeys: Set<string>;
  autoIncludedKeys: Set<string>;
  isManual: boolean;
  weightUsed: 'single' | 'double';
  blockI: BlockIResult;
  blockISingle: BlockIResult;
  blockIDouble: BlockIResult;
  blockII: BlockIIResult;
  total: number;
  /** Ob Kurs- oder Prüfungsergebnisse erfasst sind. */
  hasAnyResults: boolean;
  /** Anzuzeigende Block-I-Punkte: gültige Punktzahl oder bereits eingebrachte Punkte. */
  currentBlockIPoints: number | null;
  /** Wunschnote erreicht und Abitur bestanden. */
  targetReached: boolean;
  grade: number | null;
  complete: boolean;
  passed: boolean | null;
  checks: AbiCheck[];
  target: TargetPlan;
}

export interface ForecastCourse {
  key: string;
  subjectId: string;
  halfYear: HalfYear;
  points: number;
}

export interface ForecastExam {
  role: ExamRole;
  subjectId: string | null;
  points: number;
  source: 'entered' | 'subject' | 'average';
}

export interface ForecastBlockII {
  total: number;
  exams: ForecastExam[];
  projectedExams: number;
  issues: AbiIssue[];
}

export interface ForecastResult {
  grade: number | null;
  passed: boolean | null;
  total: number;
  blockI: BlockIResult;
  blockII: ForecastBlockII;
  currentAverage: number;
  trendPerHalfYear: number;
  realCount: number;
  projectedCount: number;
  courses: Map<string, ForecastCourse>;
}

export function courseKey(subjectId: string, halfYear: HalfYear): string {
  return `${subjectId}:${halfYear}`;
}

const HY_ORDER: Record<HalfYear, number> = { Q1: 0, Q2: 1, Q3: 2, Q4: 3 };

/** Rundet die gewichteten Noten jedes Halbjahres auf ganze Kursnotenpunkte. */
export function getAvailableCourseResults(data: AppData): Map<string, CourseResult> {
  const map = new Map<string, CourseResult>();
  for (const subject of data.subjects) {
    for (const halfYear of HALF_YEARS) {
      const stats = getSubjectHalfYearStats(data, subject.id, halfYear);
      if (stats.coursePoint !== null) {
        map.set(courseKey(subject.id, halfYear), {
          key: courseKey(subject.id, halfYear),
          subjectId: subject.id,
          halfYear,
          points: stats.coursePoint,
        });
      }
    }
  }
  return map;
}

export function getExamRoleForSubject(data: AppData, subjectId: string): ExamRole | null {
  for (const role of EXAM_ROLES) {
    if (data.exams[role].subjectId === subjectId) return role;
  }
  return null;
}

/** Alle vier Halbjahre sind gesperrt bei Prüfungsfächern und Pflichtfächern (4 HJ). */
export function isKeyLocked(data: AppData, subjectId: string): boolean {
  if (getExamRoleForSubject(data, subjectId) !== null) return true;
  return data.subjects.find((subject) => subject.id === subjectId)?.requiredCount === 4;
}

function subjectsInGroup(data: AppData, group: Subject['requirementGroup']): Subject[] {
  return data.subjects.filter((subject) => subject.requirementGroup === group);
}

/** Meldung, warum ein eingebrachtes Ergebnis nicht entfernt werden darf (Pflichtbereiche). */
export function getGroupRemovalBlockReason(
  data: AppData,
  includedKeys: Set<string>,
  key: string,
): string | null {
  const subject = data.subjects.find((item) => key.startsWith(`${item.id}:`));
  if (!subject || !includedKeys.has(key)) return null;
  if (subject.requirementGroup === 'musik-kunst') {
    const hasTwoHalfYears = (keys: Set<string>) =>
      subjectsInGroup(data, 'musik-kunst').some(
        (item) =>
          HALF_YEARS.filter((halfYear) => keys.has(courseKey(item.id, halfYear))).length >= 2,
      );
    if (hasTwoHalfYears(includedKeys)) {
      const next = new Set(includedKeys);
      next.delete(key);
      if (!hasTwoHalfYears(next)) {
        return 'Aus Musik oder Kunst müssen mindestens zwei Halbjahre in einem Fach eingebracht werden.';
      }
    }
  }
  if (subject.requirementGroup === 'naturwissenschaft') {
    const hasCompleteScience = (keys: Set<string>) =>
      subjectsInGroup(data, 'naturwissenschaft').some((item) =>
        HALF_YEARS.every((halfYear) => keys.has(courseKey(item.id, halfYear))),
      );
    if (hasCompleteScience(includedKeys)) {
      const next = new Set(includedKeys);
      next.delete(key);
      if (!hasCompleteScience(next)) {
        return 'Eine Naturwissenschaft muss mit allen vier Halbjahren eingebracht werden.';
      }
    }
  }
  return null;
}

function subjectIndex(data: AppData): Map<string, number> {
  return new Map(data.subjects.map((subject, index) => [subject.id, index]));
}

function sortByDisplayOrder(data: AppData, keys: Iterable<string>): string[] {
  const order = subjectIndex(data);
  const list = [...keys];
  list.sort((a, b) => {
    const [subjectA, hyA] = a.split(':');
    const [subjectB, hyB] = b.split(':');
    const sa = order.get(subjectA) ?? 999;
    const sb = order.get(subjectB) ?? 999;
    if (sa !== sb) return sa - sb;
    return HY_ORDER[hyA as HalfYear] - HY_ORDER[hyB as HalfYear];
  });
  return list;
}

/**
 * Automatische Auswahl für Block I:
 * 1. Pflichtfächer, Prüfungsfächer, zwei Halbjahre Musik oder Kunst und eine
 *    Naturwissenschaft über vier Halbjahre.
 * 2. Auffüllen bis mindestens 36 Ergebnisse mit den besten verfügbaren Kursen.
 * 3. Weitere Kurse bis 40 nur aufnehmen, wenn sie den Schnitt verbessern.
 */
export function computeAutoSelection(
  data: AppData,
  available: Map<string, CourseResult>,
): Set<string> {
  const selected = new Set<string>();

  for (const subject of data.subjects) {
    const keys = HALF_YEARS.map((halfYear) => courseKey(subject.id, halfYear)).filter((key) =>
      available.has(key),
    );
    const role = getExamRoleForSubject(data, subject.id);
    if (role !== null || subject.requiredCount === 4) {
      keys.forEach((key) => selected.add(key));
    } else if (subject.requiredCount === 2) {
      keys
        .sort((a, b) => {
          const pa = available.get(a)?.points ?? 0;
          const pb = available.get(b)?.points ?? 0;
          if (pb !== pa) return pb - pa;
          return HY_ORDER[a.split(':')[1] as HalfYear] - HY_ORDER[b.split(':')[1] as HalfYear];
        })
        .slice(0, 2)
        .forEach((key) => selected.add(key));
    }
  }

  // Pflichtbereich Musik/Kunst: zwei Halbjahre wahlweise in Musik oder in Kunst.
  const musicArtSubjects = subjectsInGroup(data, 'musik-kunst');
  if (musicArtSubjects.length > 0) {
    const hasTwoHalfYears = musicArtSubjects.some(
      (subject) =>
        HALF_YEARS.filter((halfYear) => selected.has(courseKey(subject.id, halfYear))).length >=
        2,
    );
    if (!hasTwoHalfYears) {
      const candidates = musicArtSubjects
        .map((subject, index) => {
          const keys = HALF_YEARS.map((halfYear) => courseKey(subject.id, halfYear))
            .filter((key) => available.has(key))
            .sort((a, b) => {
              const pa = available.get(a)?.points ?? 0;
              const pb = available.get(b)?.points ?? 0;
              if (pb !== pa) return pb - pa;
              return HY_ORDER[a.split(':')[1] as HalfYear] - HY_ORDER[b.split(':')[1] as HalfYear];
            });
          const top = keys.slice(0, 2);
          const score = top.reduce((total, key) => total + (available.get(key)?.points ?? 0), 0);
          return { top, index, score, count: keys.length };
        })
        .filter((candidate) => candidate.count > 0);
      candidates.sort((a, b) => {
        const aHasTwo = a.count >= 2;
        const bHasTwo = b.count >= 2;
        if (aHasTwo !== bHasTwo) return aHasTwo ? -1 : 1;
        if (b.score !== a.score) return b.score - a.score;
        if (b.count !== a.count) return b.count - a.count;
        return a.index - b.index;
      });
      candidates[0]?.top.forEach((key) => selected.add(key));
    }
  }

  // Pflichtbereich Naturwissenschaft: eine Naturwissenschaft mit allen vier Halbjahren.
  const scienceSubjects = subjectsInGroup(data, 'naturwissenschaft');
  if (scienceSubjects.length > 0) {
    const hasCompleteScience = (keys: Set<string>) =>
      scienceSubjects.some((subject) =>
        HALF_YEARS.every((halfYear) => keys.has(courseKey(subject.id, halfYear))),
      );
    if (!hasCompleteScience(selected)) {
      const candidates = scienceSubjects
        .map((subject, index) => {
          const keys = HALF_YEARS.map((halfYear) => courseKey(subject.id, halfYear)).filter(
            (key) => available.has(key),
          );
          const sum = keys.reduce((total, key) => total + (available.get(key)?.points ?? 0), 0);
          return { keys, index, sum, count: keys.length };
        })
        .filter((candidate) => candidate.count > 0);
      const complete = candidates.filter((candidate) => candidate.count === 4);
      const pool = complete.length > 0 ? complete : candidates;
      pool.sort((a, b) => {
        if (b.count !== a.count) return b.count - a.count;
        if (b.sum !== a.sum) return b.sum - a.sum;
        return a.index - b.index;
      });
      const chosen = pool[0];
      if (chosen) chosen.keys.forEach((key) => selected.add(key));
    }
  }

  // Erst ab 38 Ergebnissen können 36 eingebracht und zwei außerhalb bleiben (§ 38 Abs. 1).
  // Darunter zählen für den aktuellen Stand alle erfassten Ergebnisse.
  const partialSelection = available.size < 38;
  const maxIncluded = partialSelection ? available.size : Math.min(40, available.size - 2);
  const fillTarget = partialSelection ? available.size : 36;

  let count = selected.size;
  let sum = 0;
  selected.forEach((key) => {
    sum += available.get(key)?.points ?? 0;
  });

  const optional = [...available.values()]
    .filter((result) => !selected.has(result.key))
    .sort((a, b) => {
      if (b.points !== a.points) return b.points - a.points;
      return HY_ORDER[a.halfYear] - HY_ORDER[b.halfYear];
    });

  let index = 0;
  while (count < fillTarget && index < optional.length) {
    const next = optional[index++];
    selected.add(next.key);
    sum += next.points;
    count++;
  }

  while (count < maxIncluded && index < optional.length) {
    const next = optional[index];
    const currentAverage = count > 0 ? sum / count : 0;
    if (next.points > currentAverage) {
      selected.add(next.key);
      sum += next.points;
      count++;
      index++;
    } else {
      break;
    }
  }

  return selected;
}

function plural(count: number, singular: string, pluralForm = singular): string {
  return count === 1 ? singular : pluralForm;
}

/** Alle erfassten Ergebnisse sind eingebracht, aber es gibt noch keine 38 für zwei außerhalb. */
function waitsForOutsideCourses(simpleCount: number, availableCount: number): boolean {
  return availableCount < 38 && simpleCount === availableCount;
}

export function computeBlockIResult(
  data: AppData,
  available: Map<string, CourseResult>,
  included: Set<string>,
  doubleApplied: boolean,
): BlockIResult {
  const includedKeys = sortByDisplayOrder(
    data,
    [...included].filter((key) => available.has(key)),
  );
  const issues: AbiIssue[] = [];
  let hasFail = false;
  let hasWarn = false;
  const addIssue = (level: 'warn' | 'fail', text: string) => {
    issues.push({ level, text });
    if (level === 'fail') hasFail = true;
    else hasWarn = true;
  };

  let weightedSum = 0;
  let weightedCount = 0;
  let underCount = 0;
  let zeroCount = 0;
  const selectedPerSubject = new Map<string, number>();

  for (const key of includedKeys) {
    const result = available.get(key);
    if (!result) continue;
    selectedPerSubject.set(result.subjectId, (selectedPerSubject.get(result.subjectId) ?? 0) + 1);
    const role = getExamRoleForSubject(data, result.subjectId);
    const factor = doubleApplied && (role === 'P1' || role === 'P2') ? 2 : 1;
    weightedSum += result.points * factor;
    weightedCount += factor;
    if (result.points < 5) underCount += factor;
    if (result.points === 0) zeroCount++;
  }

  const simpleCount = includedKeys.length;
  const availableCount = available.size;
  const excludedCount = Math.max(0, availableCount - simpleCount);
  // (P ÷ A) × 40 gilt nur für 36 bis 40 eingebrachte Ergebnisse (§ 38 Abs. 3),
  // und mindestens zwei belegte Kurse müssen außerhalb der Einbringung bleiben (§ 38 Abs. 1).
  const points =
    simpleCount >= 36 && simpleCount <= 40 && excludedCount >= 2 && weightedCount > 0
      ? roundHalfUp((weightedSum / weightedCount) * 40)
      : null;
  // Höchstens 20 v. H. der zu berücksichtigenden Ergebnisse; Doppelgewichtungen zählen doppelt (§ 38 Abs. 5).
  const underLimit = Math.floor(weightedCount * 0.2 + 1e-9);

  // 36 bis 40 Ergebnisse und mindestens zwei belegte Kurse außerhalb der Einbringung.
  if (simpleCount > 40) {
    addIssue('fail', `Zu viele Ergebnisse: ${simpleCount} von höchstens 40 eingebracht.`);
  } else if (simpleCount < 36) {
    if (availableCount < 36) {
      addIssue(
        'warn',
        `Noch nicht genug Ergebnisse erfasst: ${simpleCount} von mindestens 36.`,
      );
    } else if (availableCount < 38) {
      addIssue(
        'warn',
        `Für 36 eingebrachte Ergebnisse müssen mindestens zwei belegte Kurse außerhalb bleiben – erfasse insgesamt mindestens 38 Ergebnisse (aktuell ${availableCount}).`,
      );
    } else {
      const missing = 36 - simpleCount;
      addIssue(
        'warn',
        `Noch ${missing} ${plural(missing, 'Ergebnis', 'Ergebnisse')} auswählen (mindestens 36).`,
      );
    }
  } else if (excludedCount < 2) {
    if (waitsForOutsideCourses(simpleCount, availableCount)) {
      addIssue(
        'warn',
        `Für 36 eingebrachte Ergebnisse müssen mindestens zwei belegte Kurse außerhalb bleiben – erfasse insgesamt mindestens 38 Ergebnisse (aktuell ${availableCount}).`,
      );
    } else {
      addIssue(
        'fail',
        `Mindestens zwei belegte Kurse müssen außerhalb der Einbringung bleiben (aktuell ${excludedCount}).`,
      );
    }
  }

  // Pflicht- und Prüfungsfächer.
  for (const subject of data.subjects) {
    const availableForSubject = HALF_YEARS.map((halfYear) =>
      courseKey(subject.id, halfYear),
    ).filter((key) => available.has(key)).length;
    const selectedForSubject = selectedPerSubject.get(subject.id) ?? 0;
    const role = getExamRoleForSubject(data, subject.id);

    if (role !== null) {
      if (availableForSubject < 4) {
        const missing = 4 - availableForSubject;
        addIssue(
          'warn',
          `${subject.name}: Prüfungsfach – ${missing} ${plural(missing, 'Halbjahresergebnis', 'Halbjahresergebnisse')} ${plural(missing, 'fehlt', 'fehlen')} noch.`,
        );
      }
      if (selectedForSubject < availableForSubject) {
        addIssue(
          'fail',
          `${subject.name} ist Prüfungsfach und muss mit allen Halbjahresergebnissen eingebracht werden.`,
        );
      }
    } else if (subject.requiredCount === 4) {
      if (availableForSubject < 4) {
        const missing = 4 - availableForSubject;
        addIssue(
          'warn',
          `${subject.name}: Pflichtfach – ${missing} ${plural(missing, 'Halbjahresergebnis', 'Halbjahresergebnisse')} ${plural(missing, 'fehlt', 'fehlen')} noch.`,
        );
      }
      if (selectedForSubject < Math.min(4, availableForSubject)) {
        addIssue(
          'fail',
          `${subject.name} ist Pflichtfach: alle vier Halbjahre müssen eingebracht werden.`,
        );
      }
    } else if (subject.requiredCount === 2) {
      if (availableForSubject < 2) {
        addIssue(
          'warn',
          `${subject.name}: mindestens zwei Pflicht-Halbjahre nötig – bisher ${availableForSubject} erfasst.`,
        );
      } else if (selectedForSubject < 2) {
        addIssue(
          'fail',
          `Aus ${subject.name} müssen mindestens zwei Halbjahre eingebracht werden.`,
        );
      }
    }
  }

  // Pflichtbereich Musik/Kunst: zwei Halbjahre wahlweise in Musik oder in Kunst.
  const musicArtSubjects = subjectsInGroup(data, 'musik-kunst');
  if (musicArtSubjects.length === 0) {
    addIssue(
      'warn',
      'Musik oder Kunst: Für Block I sind zwei Halbjahre Musik oder Kunst nötig – lege eines der Fächer an.',
    );
  } else {
    const availableForMusicArt = (subjectId: string) =>
      HALF_YEARS.filter((halfYear) => available.has(courseKey(subjectId, halfYear))).length;
    const selectedForMusicArt = (subjectId: string) =>
      HALF_YEARS.filter((halfYear) =>
        includedKeys.includes(courseKey(subjectId, halfYear)),
      ).length;
    const maxAvailable = Math.max(...musicArtSubjects.map((subject) => availableForMusicArt(subject.id)));
    if (maxAvailable < 2) {
      addIssue(
        'warn',
        `Musik oder Kunst: zwei Halbjahre sind Pflicht – bisher ${maxAvailable} von 2 erfasst.`,
      );
    } else if (!musicArtSubjects.some((subject) => selectedForMusicArt(subject.id) >= 2)) {
      addIssue(
        'fail',
        'Aus Musik oder Kunst müssen mindestens zwei Halbjahre in einem Fach eingebracht werden.',
      );
    }
  }

  // Pflichtbereich Naturwissenschaft: eine Naturwissenschaft mit allen vier Halbjahren.
  const scienceSubjects = subjectsInGroup(data, 'naturwissenschaft');
  if (scienceSubjects.length === 0) {
    addIssue(
      'warn',
      'Naturwissenschaft: Für Block I ist eine Naturwissenschaft über vier Halbjahre nötig (z. B. Biologie, Chemie oder Physik).',
    );
  } else {
    const availableForScience = (subjectId: string) =>
      HALF_YEARS.filter((halfYear) => available.has(courseKey(subjectId, halfYear))).length;
    const completeAvailable = scienceSubjects.filter(
      (subject) => availableForScience(subject.id) === 4,
    );
    if (completeAvailable.length === 0) {
      const maxAvailable = Math.max(
        ...scienceSubjects.map((subject) => availableForScience(subject.id)),
      );
      addIssue(
        'warn',
        `Naturwissenschaft: mindestens ein Fach mit vier Halbjahresergebnissen nötig – bisher höchstens ${maxAvailable} von 4 erfasst.`,
      );
    } else if (
      !completeAvailable.some((subject) => (selectedPerSubject.get(subject.id) ?? 0) === 4)
    ) {
      addIssue('fail', 'Eine Naturwissenschaft muss mit allen vier Halbjahren eingebracht werden.');
    }
  }

  if (zeroCount > 0) {
    addIssue('fail', `${zeroCount}× 0 Punkte in Block I – Ergebnisse mit 0 Punkten sind nicht zulässig.`);
  }
  if (underCount > underLimit) {
    addIssue(
      'fail',
      `Zu viele Unterkurse: ${underCount} von höchstens ${underLimit} Ergebnissen unter 5 Punkten.`,
    );
  }
  if (points !== null && points < 200) {
    addIssue('fail', `Block I erreicht ${points} Punkte – mindestens 200 sind nötig.`);
  }

  const status: AbiLevel = hasFail ? 'fail' : hasWarn ? 'warn' : 'ok';
  return {
    mode: doubleApplied ? 'double' : 'single',
    includedKeys,
    simpleCount,
    weightedCount,
    points,
    earnedPoints: weightedSum,
    underCount,
    underLimit,
    zeroCount,
    availableCount,
    excludedCount,
    status,
    valid: !hasFail,
    issues,
  };
}

function computeBlockII(data: AppData): BlockIIResult {
  const issues: AbiIssue[] = [];
  let hasFail = false;
  let hasWarn = false;
  const addIssue = (level: 'warn' | 'fail', text: string) => {
    issues.push({ level, text });
    if (level === 'fail') hasFail = true;
    else hasWarn = true;
  };

  let total = 0;
  let missing = 0;
  let countFive = 0;
  let eAFive = false;
  let distinct = true;
  const usedSubjects = new Set<string>();

  for (const role of EXAM_ROLES) {
    const assignment = data.exams[role];
    const meta = EXAM_META[role];
    const hasSubject = assignment.subjectId !== null;
    const hasPoints = assignment.points !== null;

    if (!hasSubject || !hasPoints) {
      missing++;
      if (hasSubject && usedSubjects.has(assignment.subjectId as string)) distinct = false;
      if (hasSubject) usedSubjects.add(assignment.subjectId as string);
      continue;
    }

    const subjectId = assignment.subjectId as string;
    const points = assignment.points as number;
    if (usedSubjects.has(subjectId)) distinct = false;
    usedSubjects.add(subjectId);
    total += points * 4;
    if (points >= 5) countFive++;
    if (meta.eA && points >= 5) eAFive = true;
    if (meta.written && points < 1) {
      addIssue('fail', `${meta.short}: Schriftliche Prüfungen brauchen mindestens 1 Punkt.`);
    }
  }

  if (!distinct) {
    addIssue('fail', 'Jedes Prüfungsfach braucht ein eigenes Fach.');
  }
  if (missing > 0) {
    addIssue('warn', 'Noch nicht alle Prüfungsfächer und -ergebnisse eingetragen.');
  }
  const complete = missing === 0;

  if (complete) {
    if (total < 100) {
      addIssue('fail', `Block II erreicht ${total} Punkte – mindestens 100 sind nötig.`);
    }
    if (countFive < 3) {
      addIssue(
        'fail',
        `Mindestens drei Prüfungen brauchen je mindestens 5 Punkte (aktuell ${countFive}).`,
      );
    }
    if (!eAFive) {
      addIssue(
        'fail',
        'Mindestens eine Prüfung auf erhöhtem Niveau (P1 oder P2) braucht mindestens 5 Punkte.',
      );
    }
  }

  const status: AbiLevel = hasFail ? 'fail' : hasWarn || !complete ? 'warn' : 'ok';
  return {
    total,
    max: 300,
    complete,
    status,
    valid: !hasFail,
    countFive,
    eAFive,
    distinct,
    missing,
    issues,
  };
}

/** Abiturnote aus der Gesamtpunktzahl (KMK-Tabelle, 823–900 P = 1,0). */
export function gradeFromTotal(total: number): number | null {
  if (total < 300) return null;
  const raw = 17 / 3 - total / 180;
  const truncated = Math.floor(raw * 10 + 1e-9) / 10;
  return Math.round(Math.max(1.0, Math.min(4.0, truncated)) * 10) / 10;
}

/** Niedrigste Gesamtpunktzahl, mit der eine Wunschnote erreicht wird. */
export function minTotalForGrade(targetGrade: number): number {
  for (let total = 300; total <= 900; total++) {
    const grade = gradeFromTotal(total);
    if (grade !== null && grade <= targetGrade + 1e-9) return total;
  }
  return 900;
}

export function buildTargetPlan(
  data: AppData,
  total: number,
  blockIPoints: number | null,
  blockIIPoints: number,
  openExams: number,
): TargetPlan {
  const grade = data.settings.goalGrade;
  const requiredTotal = minTotalForGrade(grade);
  const missing = Math.max(0, requiredTotal - total);
  const buffer = Math.max(0, total - requiredTotal);
  const blockIReady = blockIPoints !== null;
  const neededBlockII = blockIReady ? Math.max(0, requiredTotal - (blockIPoints ?? 0)) : 0;
  // Punkte, die in Block II noch fehlen und aus offenen Prüfungen kommen müssen.
  const remainingBlockII = blockIReady ? Math.max(0, neededBlockII - blockIIPoints) : 0;
  const neededExamSum = blockIReady ? Math.ceil(remainingBlockII / 4) : 0;
  return {
    grade,
    requiredTotal,
    missing,
    buffer,
    achieved: total >= requiredTotal,
    blockIReady,
    neededBlockII,
    blockIIPoints,
    neededExamSum,
    neededExamAverage: blockIReady && openExams > 0 ? neededExamSum / openExams : 0,
    openExams,
    reachable: blockIReady
      ? openExams > 0
        ? neededExamSum <= openExams * 15
        : remainingBlockII <= 0
      : false,
  };
}

function chooseBlockI(
  mode: WeightMode,
  single: BlockIResult,
  double: BlockIResult,
): BlockIResult {
  if (mode === 'single') return single;
  if (mode === 'double') return double;
  if (single.valid && double.valid) {
    return (double.points ?? -1) > (single.points ?? -1) ? double : single;
  }
  if (single.valid) return single;
  if (double.valid) return double;
  return (double.points ?? -1) > (single.points ?? -1) ? double : single;
}

export function buildAbiPlan(data: AppData): AbiPlan {
  const available = getAvailableCourseResults(data);
  const autoIncludedKeys = computeAutoSelection(data, available);
  const isManual = data.manualSelection !== null;
  const includedKeys = isManual
    ? new Set(data.manualSelection?.filter((key) => available.has(key)) ?? [])
    : new Set(autoIncludedKeys);

  const blockISingle = computeBlockIResult(data, available, includedKeys, false);
  const blockIDouble = computeBlockIResult(data, available, includedKeys, true);

  const blockI = chooseBlockI(data.weightMode, blockISingle, blockIDouble);

  const blockII = computeBlockII(data);
  const hasCourseResults = available.size > 0;
  const hasAnyResults = hasCourseResults || blockII.total > 0;
  // Aktueller Stand: gültige Block-I-Punktzahl, sonst die bereits eingebrachten Punkte.
  const currentBlockIPoints = blockI.points ?? (hasCourseResults ? blockI.earnedPoints : null);
  const total = (blockI.points ?? blockI.earnedPoints) + blockII.total;
  // Warn-Hinweise in Block I bedeuten: Es fehlen noch Daten oder Ergebnisse.
  // Harte Regelverstöße (fail) bei vollständigen Daten führen dagegen zu "nicht bestanden".
  const blockIOpen = blockI.issues.some((issue) => issue.level === 'warn');
  const complete = blockII.complete && !blockIOpen;
  const passed = complete
    ? blockI.status === 'ok' && blockII.status === 'ok' && total >= 300
    : null;
  const grade = complete && passed ? gradeFromTotal(total) : null;

  const totalKnown = blockI.points !== null && blockII.complete;
  const checks: AbiCheck[] = [
    {
      id: 'count',
      label: '36 bis 40 Ergebnisse in Block I',
      detail: `${blockI.simpleCount} ${blockI.simpleCount === 1 ? 'Ergebnis' : 'Ergebnisse'} eingebracht`,
      status: blockI.simpleCount > 40 ? 'fail' : blockI.simpleCount >= 36 ? 'ok' : 'warn',
    },
    {
      id: 'excluded',
      label: 'Mindestens 2 belegte Kurse außerhalb',
      detail: `${blockI.excludedCount} von mindestens 2 · ${blockI.availableCount} belegt`,
      status:
        blockI.simpleCount < 36 || blockI.simpleCount > 40
          ? 'warn'
          : blockI.excludedCount >= 2
            ? 'ok'
            : waitsForOutsideCourses(blockI.simpleCount, blockI.availableCount)
              ? 'warn'
              : 'fail',
    },
    {
      id: 'block1',
      label: 'Block I: mindestens 200 Punkte',
      detail:
        blockI.points !== null
          ? `${blockI.points} von 600 P`
          : blockI.simpleCount >= 36 && blockI.excludedCount < 2
            ? `${blockI.excludedCount} von mindestens 2 Kursen außerhalb${
                blockI.simpleCount > 0 ? ` · ${blockI.earnedPoints} P bisher` : ''
              }`
            : `${blockI.simpleCount} von 36 Ergebnissen${
                blockI.simpleCount > 0 ? ` · ${blockI.earnedPoints} P bisher` : ''
              }`,
      status:
        blockI.points !== null
          ? blockI.points >= 200
            ? 'ok'
            : 'fail'
          : blockI.simpleCount < 36 ||
              waitsForOutsideCourses(blockI.simpleCount, blockI.availableCount)
            ? 'warn'
            : 'fail',
    },
    {
      id: 'under',
      label: 'Höchstens 20 % unter 5 Punkten',
      detail: `${blockI.underCount} von ${blockI.underLimit} erlaubt${blockI.zeroCount > 0 ? ` · ${blockI.zeroCount}× 0 P` : ''}`,
      status:
        blockI.weightedCount === 0 || blockI.simpleCount < 36
          ? 'warn'
          : blockI.zeroCount > 0 || blockI.underCount > blockI.underLimit
            ? 'fail'
            : 'ok',
    },
    {
      id: 'block2',
      label: 'Block II: mindestens 100 Punkte',
      detail: `${blockII.total} von 300 P`,
      status: !blockII.complete ? 'warn' : blockII.total < 100 ? 'fail' : 'ok',
    },
    {
      id: 'three',
      label: '3 Prüfungen mit mind. 5 Punkten – inkl. eA',
      detail: `${blockII.countFive} von 3${blockII.eAFive ? ' · eA erreicht' : ' · eA offen'}`,
      status: !blockII.complete ? 'warn' : blockII.countFive >= 3 && blockII.eAFive ? 'ok' : 'fail',
    },
    {
      id: 'overall',
      label: 'Gesamt: mindestens 300 Punkte',
      detail: totalKnown
        ? `${total} von 900 P`
        : blockI.points === null
          ? `Block I offen · ${total} P bisher`
          : `${total} von 900 P · Prüfungen offen`,
      status: totalKnown ? (total >= 300 ? 'ok' : 'fail') : 'warn',
    },
  ];

  // Fehlende Punkte bis zur Wunschnote beziehen sich auf den aktuellen Stand.
  // Die Prüfungsplanung ist erst mit einer gültigen Block-I-Punktzahl aussagekräftig.
  const target = buildTargetPlan(data, total, blockI.points, blockII.total, blockII.missing);
  const targetReached = passed === true && target.achieved;

  return {
    available,
    includedKeys,
    autoIncludedKeys,
    isManual,
    weightUsed: blockI.mode,
    blockI,
    blockISingle,
    blockIDouble,
    blockII,
    total,
    hasAnyResults,
    currentBlockIPoints,
    targetReached,
    grade,
    complete,
    passed,
    checks,
    target,
  };
}

function fitLinear(points: Array<{ x: number; y: number }>): {
  slope: number;
  intercept: number;
} {
  if (points.length === 0) return { slope: 0, intercept: 0 };
  if (points.length === 1) return { slope: 0, intercept: points[0].y };
  const count = points.length;
  const meanX = points.reduce((sum, point) => sum + point.x, 0) / count;
  const meanY = points.reduce((sum, point) => sum + point.y, 0) / count;
  let numerator = 0;
  let denominator = 0;
  for (const point of points) {
    numerator += (point.x - meanX) * (point.y - meanY);
    denominator += (point.x - meanX) ** 2;
  }
  const slope = denominator > 0 ? numerator / denominator : 0;
  return { slope, intercept: meanY - slope * meanX };
}

function clampCoursePoint(value: number): number {
  return Math.max(0, Math.min(15, roundHalfUp(value)));
}

/**
 * Prognose nach aktuellem Stand: Sie beruht ausschließlich auf den eingetragenen Noten.
 * Fehlende Halbjahresergebnisse und Prüfungen werden mit dem bisherigen Stand und dem
 * linearen Entwicklungstrend hochgerechnet. Ohne Noten gibt es keine Prognose.
 */
export function buildForecast(data: AppData): ForecastResult | null {
  const realAvailable = getAvailableCourseResults(data);
  if (realAvailable.size === 0) return null;

  const halfYearPoints: Array<{ x: number; y: number }> = [];
  HALF_YEARS.forEach((halfYear, index) => {
    const values = [...realAvailable.values()]
      .filter((result) => result.halfYear === halfYear)
      .map((result) => result.points);
    if (values.length > 0) {
      halfYearPoints.push({
        x: index,
        y: values.reduce((sum, value) => sum + value, 0) / values.length,
      });
    }
  });
  const globalFit = fitLinear(halfYearPoints);
  const globalLevelAt = (index: number) =>
    Math.max(0, Math.min(15, globalFit.intercept + globalFit.slope * index));

  const courses = new Map<string, ForecastCourse>();
  let projectedCount = 0;
  for (const subject of data.subjects) {
    const realPoints: Array<{ index: number; points: number }> = [];
    HALF_YEARS.forEach((halfYear, index) => {
      const result = realAvailable.get(courseKey(subject.id, halfYear));
      if (result) realPoints.push({ index, points: result.points });
    });
    const subjectFit =
      realPoints.length >= 2
        ? fitLinear(realPoints.map((point) => ({ x: point.index, y: point.points })))
        : null;

    HALF_YEARS.forEach((halfYear, index) => {
      const key = courseKey(subject.id, halfYear);
      const real = realAvailable.get(key);
      if (real) {
        courses.set(key, { ...real });
        return;
      }
      let points: number;
      if (subjectFit) {
        points = clampCoursePoint(subjectFit.intercept + subjectFit.slope * index);
      } else if (realPoints.length === 1) {
        // Ein vorhandener Fachwert, ergänzt um die globale Entwicklung der Halbjahre.
        const anchor = realPoints[0];
        points = clampCoursePoint(anchor.points + globalFit.slope * (index - anchor.index));
      } else {
        points = clampCoursePoint(globalLevelAt(index));
      }
      courses.set(key, { key, subjectId: subject.id, halfYear, points });
      projectedCount++;
    });
  }

  const available = new Map<string, CourseResult>();
  for (const course of courses.values()) {
    available.set(course.key, {
      key: course.key,
      subjectId: course.subjectId,
      halfYear: course.halfYear,
      points: course.points,
    });
  }

  const includedKeys = computeAutoSelection(data, available);
  const blockISingle = computeBlockIResult(data, available, includedKeys, false);
  const blockIDouble = computeBlockIResult(data, available, includedKeys, true);
  const blockI = chooseBlockI(data.weightMode, blockISingle, blockIDouble);

  const levelQ4 = clampCoursePoint(globalLevelAt(HALF_YEARS.length - 1));
  const exams: ForecastExam[] = [];
  const issues: AbiIssue[] = [];
  let hasFail = false;
  let totalII = 0;
  let projectedExams = 0;
  let countFive = 0;
  let eAFive = false;
  let distinct = true;
  const seenSubjects = new Set<string>();
  const addIssue = (text: string) => {
    issues.push({ level: 'fail', text });
    hasFail = true;
  };

  for (const role of EXAM_ROLES) {
    const meta = EXAM_META[role];
    const assignment = data.exams[role];
    let points: number;
    let source: ForecastExam['source'];
    if (assignment.subjectId !== null && assignment.points !== null) {
      points = assignment.points;
      source = 'entered';
    } else if (assignment.subjectId !== null) {
      points = courses.get(courseKey(assignment.subjectId, 'Q4'))?.points ?? levelQ4;
      source = 'subject';
      projectedExams++;
    } else {
      points = levelQ4;
      source = 'average';
      projectedExams++;
    }
    if (assignment.subjectId !== null) {
      if (seenSubjects.has(assignment.subjectId)) distinct = false;
      seenSubjects.add(assignment.subjectId);
    }
    exams.push({ role, subjectId: assignment.subjectId, points, source });
    totalII += points * 4;
    if (points >= 5) countFive++;
    if (meta.eA && points >= 5) eAFive = true;
    if (meta.written && points < 1) {
      addIssue(`${meta.short}: Schriftliche Prüfungen brauchen mindestens 1 Punkt.`);
    }
  }

  if (!distinct) addIssue('Jedes Prüfungsfach braucht ein eigenes Fach.');
  if (totalII < 100) {
    addIssue(`Block II erreicht ${totalII} Punkte – mindestens 100 sind nötig.`);
  }
  if (countFive < 3) {
    addIssue(`Mindestens drei Prüfungen brauchen je mindestens 5 Punkte (aktuell ${countFive}).`);
  }
  if (!eAFive) {
    addIssue('Mindestens eine Prüfung auf erhöhtem Niveau (P1 oder P2) braucht mindestens 5 Punkte.');
  }

  const total = (blockI.points ?? 0) + totalII;
  // Warn-Hinweise in Block I bedeuten: Die Prognose ist so noch nicht belastbar
  // (z. B. zu wenige Kurse für die Zwei-außerhalb-Regel).
  const blockIIncomplete =
    blockI.points === null || blockI.issues.some((issue) => issue.level === 'warn');
  const passed = blockIIncomplete
    ? null
    : blockI.status === 'ok' && !hasFail && total >= 300;
  const grade = passed ? gradeFromTotal(total) : null;
  const currentAverage =
    [...realAvailable.values()].reduce((sum, result) => sum + result.points, 0) /
    realAvailable.size;

  return {
    grade,
    passed,
    total,
    blockI,
    blockII: {
      total: totalII,
      exams,
      projectedExams,
      issues,
    },
    currentAverage,
    trendPerHalfYear: globalFit.slope,
    realCount: realAvailable.size,
    projectedCount,
    courses,
  };
}
