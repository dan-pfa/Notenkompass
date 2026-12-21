import { HALF_YEARS, type AppData, type GradeEntry, type HalfYear, type Subject } from '../src/types';
import { createEmptyExams, DEFAULT_GROUPS } from '../src/lib/storage';

/** Vollständiges Testprofil mit Noten (nur für Tests, nicht Teil der App). */
const DEMO_SUBJECTS: Subject[] = [
  { id: 's-deutsch', name: 'Deutsch', short: 'D', icon: 'book', color: '#D9654A', category: 'Sprachen', track: 'GK', requiredCount: 4, requirementGroup: null, createdAt: 1 },
  { id: 's-mathe', name: 'Mathematik', short: 'M', icon: 'calculator', color: '#3B76D6', category: 'MINT', track: 'LK', requiredCount: 4, requirementGroup: null, createdAt: 2 },
  { id: 's-englisch', name: 'Englisch', short: 'E', icon: 'languages', color: '#8A6BD1', category: 'Sprachen', track: 'LK', requiredCount: 0, requirementGroup: null, createdAt: 3 },
  { id: 's-biologie', name: 'Biologie', short: 'BIO', icon: 'dna', color: '#5B8F2E', category: 'MINT', track: 'LK', requiredCount: 0, requirementGroup: 'naturwissenschaft', createdAt: 4 },
  { id: 's-geschichte', name: 'Geschichte', short: 'GES', icon: 'landmark', color: '#B26B3E', category: 'Gesellschaft', track: 'GK', requiredCount: 4, requirementGroup: null, createdAt: 5 },
  { id: 's-chemie', name: 'Chemie', short: 'CH', icon: 'flask', color: '#2B9A8C', category: 'MINT', track: 'LK', requiredCount: 0, requirementGroup: 'naturwissenschaft', createdAt: 6 },
  { id: 's-politik', name: 'Politik', short: 'POL', icon: 'scale', color: '#5C7896', category: 'Gesellschaft', track: 'GK', requiredCount: 0, requirementGroup: null, createdAt: 7 },
  { id: 's-sport', name: 'Sport', short: 'SP', icon: 'dumbbell', color: '#D69528', category: 'Kunst & Sport', track: 'WPF', requiredCount: 0, requirementGroup: null, createdAt: 8 },
  { id: 's-musik', name: 'Musik', short: 'MU', icon: 'music', color: '#C65888', category: 'Kunst & Sport', track: 'WPF', requiredCount: 0, requirementGroup: 'musik-kunst', createdAt: 9 },
  { id: 's-geografie', name: 'Geografie', short: 'GEO', icon: 'globe', color: '#3B8C6A', category: 'Gesellschaft', track: 'WPF', requiredCount: 0, requirementGroup: null, createdAt: 10 },
  { id: 's-informatik', name: 'Informatik', short: 'INF', icon: 'code', color: '#5278C8', category: 'MINT', track: 'WPF', requiredCount: 0, requirementGroup: null, createdAt: 11 },
];

const DEMO_POINTS: Record<string, Record<HalfYear, number>> = {
  's-deutsch': { Q1: 10, Q2: 11, Q3: 10, Q4: 11 },
  's-mathe': { Q1: 8, Q2: 9, Q3: 9, Q4: 10 },
  's-englisch': { Q1: 12, Q2: 12, Q3: 13, Q4: 13 },
  's-biologie': { Q1: 11, Q2: 12, Q3: 12, Q4: 13 },
  's-geschichte': { Q1: 9, Q2: 10, Q3: 11, Q4: 11 },
  's-chemie': { Q1: 9, Q2: 9, Q3: 10, Q4: 10 },
  's-politik': { Q1: 10, Q2: 11, Q3: 10, Q4: 11 },
  's-sport': { Q1: 12, Q2: 12, Q3: 13, Q4: 12 },
  's-musik': { Q1: 11, Q2: 11, Q3: 11, Q4: 11 },
  's-geografie': { Q1: 8, Q2: 9, Q3: 9, Q4: 10 },
  's-informatik': { Q1: 12, Q2: 12, Q3: 13, Q4: 12 },
};

const DEMO_DATES: Record<HalfYear, [string, string, string, string]> = {
  Q1: ['2025-09-18', '2025-11-06', '2026-01-15', '2026-01-22'],
  Q2: ['2026-02-26', '2026-04-16', '2026-06-04', '2026-06-11'],
  Q3: ['2026-09-24', '2026-11-12', '2026-12-17', '2026-12-11'],
  Q4: ['2027-02-25', '2027-04-22', '2027-06-10', '2027-06-17'],
};

function demoTestsNote(subject: Subject): string {
  if (subject.category === 'Sprachen') return 'Vokabeltest';
  if (subject.id === 's-mathe') return 'Rechenübung';
  if (subject.category === 'Kunst & Sport') return 'Praxisnachweis';
  return 'Kurztest';
}

function buildDemoGrades(): GradeEntry[] {
  const grades: GradeEntry[] = [];
  let stamp = 1000;

  for (const subject of DEMO_SUBJECTS) {
    for (const halfYear of HALF_YEARS) {
      const target = DEMO_POINTS[subject.id][halfYear];
      const dates = DEMO_DATES[halfYear];
      const add = (suffix: string, groupId: string, points: number, note: string, date: string) => {
        grades.push({
          id: `e-${subject.id}-${halfYear}-${suffix}`,
          subjectId: subject.id,
          halfYear,
          groupId,
          points: Math.max(0, Math.min(15, points)),
          weight: 1,
          note,
          date,
          createdAt: stamp++,
        });
      };

      add('klausur', 'g-klausur', target, `Klausur ${HALF_YEARS.indexOf(halfYear) + 1}`, dates[0]);
      add('muendlich', 'g-muendlich', target + 1, 'Mündliche Mitarbeit', dates[1]);
      add('test', 'g-test', target - 1, demoTestsNote(subject), dates[2]);
      if (halfYear === 'Q2' || halfYear === 'Q4') {
        add('hausaufgabe', 'g-hausaufgabe', target, 'Hausaufgaben', dates[3]);
      }
    }
  }
  return grades;
}

export function createDemoData(): AppData {
  return {
    version: 1,
    onboardingDone: true,
    subjects: DEMO_SUBJECTS.map((subject) => ({ ...subject })),
    groups: DEFAULT_GROUPS.map((group) => ({ ...group })),
    grades: buildDemoGrades(),
    exams: {
      ...createEmptyExams(),
      P1: { subjectId: 's-englisch', points: 11 },
      P2: { subjectId: 's-biologie', points: 12 },
      P3: { subjectId: 's-chemie', points: 9 },
      P4: { subjectId: 's-politik', points: 10 },
      P5: { subjectId: 's-sport', points: 12 },
    },
    weightMode: 'auto',
    manualSelection: null,
    settings: {
      theme: 'light',
      decimals: 1,
      profileName: 'Lena Hartmann',
      school: 'Gymnasium in Sachsen-Anhalt',
      abiYear: '2027',
      goalGrade: 2.0,
    },
    activeHalfYear: 'Q3',
  };
}
