export const HALF_YEARS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;
export type HalfYear = (typeof HALF_YEARS)[number];

export const EXAM_ROLES = ['P1', 'P2', 'P3', 'P4', 'P5'] as const;
export type ExamRole = (typeof EXAM_ROLES)[number];

export type RequiredCount = 0 | 2 | 4;
export const REQUIREMENT_GROUPS = ['musik-kunst', 'naturwissenschaft'] as const;
export type RequirementGroup = (typeof REQUIREMENT_GROUPS)[number];
export const SUBJECT_TRACKS = ['LK', 'GK', 'WPF'] as const;
export type SubjectTrack = (typeof SUBJECT_TRACKS)[number];

export const SUBJECT_TRACK_META: Record<SubjectTrack, { short: string; label: string }> = {
  LK: { short: 'LK', label: 'Leistungskurs' },
  GK: { short: 'GK', label: 'Grundkurs' },
  WPF: { short: 'WPF', label: 'Wahlpflichtfach' },
};

export interface Subject {
  id: string;
  name: string;
  short: string;
  icon: string;
  color: string;
  category: string;
  track: SubjectTrack;
  requiredCount: RequiredCount;
  requirementGroup: RequirementGroup | null;
  createdAt: number;
}

export interface GradeGroup {
  id: string;
  name: string;
  weight: number;
}

export interface GradeEntry {
  id: string;
  subjectId: string;
  halfYear: HalfYear;
  groupId: string;
  points: number;
  weight: number;
  note: string;
  date: string;
  createdAt: number;
}

export interface ExamAssignment {
  subjectId: string | null;
  points: number | null;
}

export type ExamSetup = Record<ExamRole, ExamAssignment>;
export type WeightMode = 'auto' | 'double' | 'single';
export type ThemeSetting = 'light' | 'dark' | 'system';

export interface Settings {
  theme: ThemeSetting;
  decimals: 1 | 2;
  profileName: string;
  school: string;
  abiYear: string;
  goalGrade: number;
}

export interface AppData {
  version: 1;
  onboardingDone: boolean;
  subjects: Subject[];
  groups: GradeGroup[];
  grades: GradeEntry[];
  exams: ExamSetup;
  weightMode: WeightMode;
  manualSelection: string[] | null;
  settings: Settings;
  activeHalfYear: HalfYear;
}

export interface HalfYearMeta {
  label: HalfYear;
  sub: string;
  long: string;
}

export const HALF_YEAR_META: Record<HalfYear, HalfYearMeta> = {
  Q1: { label: 'Q1', sub: '11/1', long: 'Q1 · Jahrgang 11, Halbjahr 1' },
  Q2: { label: 'Q2', sub: '11/2', long: 'Q2 · Jahrgang 11, Halbjahr 2' },
  Q3: { label: 'Q3', sub: '12/1', long: 'Q3 · Jahrgang 12, Halbjahr 1' },
  Q4: { label: 'Q4', sub: '12/2', long: 'Q4 · Jahrgang 12, Halbjahr 2' },
};

export interface ExamMeta {
  role: ExamRole;
  short: string;
  title: string;
  kind: string;
  written: boolean;
  eA: boolean;
}

export const EXAM_META: Record<ExamRole, ExamMeta> = {
  P1: {
    role: 'P1',
    short: 'P1',
    title: '1. Prüfungsfach',
    kind: 'schriftlich · erhöhtes Niveau',
    written: true,
    eA: true,
  },
  P2: {
    role: 'P2',
    short: 'P2',
    title: '2. Prüfungsfach',
    kind: 'schriftlich · erhöhtes Niveau',
    written: true,
    eA: true,
  },
  P3: {
    role: 'P3',
    short: 'P3',
    title: '3. Prüfungsfach',
    kind: 'schriftlich · grundlegendes Niveau',
    written: true,
    eA: false,
  },
  P4: {
    role: 'P4',
    short: 'P4',
    title: '4. Prüfungsfach',
    kind: 'schriftlich · grundlegendes Niveau',
    written: true,
    eA: false,
  },
  P5: {
    role: 'P5',
    short: 'P5',
    title: '5. Prüfungsfach',
    kind: 'mündlich',
    written: false,
    eA: false,
  },
};

export type PageId = 'uebersicht' | 'faecher' | 'abitur' | 'werkzeuge' | 'einstellungen';
