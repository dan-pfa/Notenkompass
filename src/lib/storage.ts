import {
  EXAM_ROLES,
  HALF_YEARS,
  SUBJECT_TRACKS,
  type AppData,
  type ExamRole,
  type ExamSetup,
  type GradeEntry,
  type GradeGroup,
  type HalfYear,
  type RequirementGroup,
  type Settings,
  type Subject,
  type SubjectTrack,
  type WeightMode,
} from '../types';
import { APP_SLUG } from './brand';
import { EXAM_GROUP_ID } from './grades';

export const STORAGE_KEY = `${APP_SLUG}:v1`;
const PENDING_STORAGE_KEY = `${APP_SLUG}:v1:pending`;
const LEGACY_STORAGE_KEY = 'notan-oberstufe:v1';

export const DEFAULT_GROUPS: GradeGroup[] = [
  { id: EXAM_GROUP_ID, name: 'Klausur', weight: 2 },
  { id: 'g-muendlich', name: 'Mündlich', weight: 1 },
  { id: 'g-test', name: 'Test', weight: 1 },
  { id: 'g-hausaufgabe', name: 'Hausaufgabe', weight: 1 },
];

export const DEFAULT_SETTINGS: Settings = {
  theme: 'light',
  decimals: 1,
  profileName: '',
  school: '',
  abiYear: '2027',
  goalGrade: 2.0,
};

/** Standardfächer: LK, GK und WPF – ohne Noten und ohne Prüfungsbelegung. */
export const INITIAL_SUBJECTS: Subject[] = [
  {
    id: 's-mathe',
    name: 'Mathematik',
    short: 'M',
    icon: 'calculator',
    color: '#3B76D6',
    category: 'MINT',
    track: 'LK',
    requiredCount: 4,
    requirementGroup: null,
    createdAt: 1,
  },
  {
    id: 's-physik',
    name: 'Physik',
    short: 'PH',
    icon: 'atom',
    color: '#4F6D9A',
    category: 'MINT',
    track: 'LK',
    requiredCount: 0,
    requirementGroup: 'naturwissenschaft',
    createdAt: 2,
  },
  {
    id: 's-chemie',
    name: 'Chemie',
    short: 'CH',
    icon: 'flask',
    color: '#2B9A8C',
    category: 'MINT',
    track: 'LK',
    requiredCount: 0,
    requirementGroup: 'naturwissenschaft',
    createdAt: 3,
  },
  {
    id: 's-deutsch',
    name: 'Deutsch',
    short: 'D',
    icon: 'book',
    color: '#D9654A',
    category: 'Sprachen',
    track: 'GK',
    requiredCount: 4,
    requirementGroup: null,
    createdAt: 4,
  },
  {
    id: 's-geschichte',
    name: 'Geschichte',
    short: 'GES',
    icon: 'landmark',
    color: '#B26B3E',
    category: 'Gesellschaft',
    track: 'GK',
    requiredCount: 4,
    requirementGroup: null,
    createdAt: 5,
  },
  {
    id: 's-englisch',
    name: 'Englisch',
    short: 'E',
    icon: 'languages',
    color: '#8A6BD1',
    category: 'Sprachen',
    track: 'GK',
    requiredCount: 0,
    requirementGroup: null,
    createdAt: 6,
  },
  {
    id: 's-spanisch',
    name: 'Spanisch',
    short: 'SPA',
    icon: 'languages',
    color: '#D69528',
    category: 'Sprachen',
    track: 'GK',
    requiredCount: 0,
    requirementGroup: null,
    createdAt: 7,
  },
  {
    id: 's-geografie',
    name: 'Geografie',
    short: 'GEO',
    icon: 'globe',
    color: '#3B8C6A',
    category: 'Gesellschaft',
    track: 'WPF',
    requiredCount: 0,
    requirementGroup: null,
    createdAt: 8,
  },
  {
    id: 's-musik',
    name: 'Musik',
    short: 'MU',
    icon: 'music',
    color: '#C65888',
    category: 'Kunst & Sport',
    track: 'WPF',
    requiredCount: 0,
    requirementGroup: 'musik-kunst',
    createdAt: 9,
  },
  {
    id: 's-sport',
    name: 'Sport',
    short: 'SP',
    icon: 'dumbbell',
    color: '#D69528',
    category: 'Kunst & Sport',
    track: 'WPF',
    requiredCount: 0,
    requirementGroup: null,
    createdAt: 10,
  },
  {
    id: 's-informatik',
    name: 'Informatik',
    short: 'INF',
    icon: 'code',
    color: '#5278C8',
    category: 'MINT',
    track: 'WPF',
    requiredCount: 0,
    requirementGroup: null,
    createdAt: 11,
  },
  {
    id: 's-religion',
    name: 'Religion',
    short: 'REL',
    icon: 'heart',
    color: '#5C7896',
    category: 'Gesellschaft',
    track: 'WPF',
    requiredCount: 0,
    requirementGroup: null,
    createdAt: 12,
  },
];

export function createEmptyExams(): ExamSetup {
  return Object.fromEntries(
    EXAM_ROLES.map((role) => [role, { subjectId: null, points: null }]),
  ) as ExamSetup;
}

/** Frischer Standardzustand: nur die Fächerliste, keine Noten, kein Name. */
export function createInitialData(): AppData {
  return {
    version: 1,
    onboardingDone: false,
    subjects: INITIAL_SUBJECTS.map((subject) => ({ ...subject })),
    groups: DEFAULT_GROUPS.map((group) => ({ ...group })),
    grades: [],
    exams: createEmptyExams(),
    weightMode: 'auto',
    manualSelection: null,
    settings: { ...DEFAULT_SETTINGS },
    activeHalfYear: 'Q1',
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asFiniteNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function isHalfYear(value: unknown): value is HalfYear {
  return typeof value === 'string' && (HALF_YEARS as readonly string[]).includes(value);
}

function asTrack(value: unknown): SubjectTrack {
  return typeof value === 'string' && (SUBJECT_TRACKS as readonly string[]).includes(value)
    ? (value as SubjectTrack)
    : 'GK';
}

/** Prüft und normalisiert Daten aus localStorage oder einem Backup. */
export function normalizeData(input: unknown): AppData | null {
  if (!isRecord(input)) return null;
  // Alte Beispieldaten („Lena Hartmann“) werden nicht mehr übernommen.
  if (input.isDemo === true) return null;
  if (
    !Array.isArray(input.subjects) ||
    !Array.isArray(input.groups) ||
    !Array.isArray(input.grades) ||
    !isRecord(input.settings)
  ) {
    return null;
  }

  const groups: GradeGroup[] = [];
  const groupIds = new Set<string>();
  for (const raw of input.groups) {
    if (!isRecord(raw)) continue;
    if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || groupIds.has(raw.id)) continue;
    const weight = asFiniteNumber(raw.weight);
    groups.push({
      id: raw.id,
      name: raw.name.trim() || 'Gruppe',
      weight: Math.max(0.5, Math.min(10, weight ?? 1)),
    });
    groupIds.add(raw.id);
  }
  if (groups.length === 0) return null;
  // Die Klausur-Gruppe ist für die feste 40-%-Gewichtung (Sport 20 %) nötig.
  if (!groupIds.has(EXAM_GROUP_ID)) {
    groups.push({ id: EXAM_GROUP_ID, name: 'Klausur', weight: 2 });
    groupIds.add(EXAM_GROUP_ID);
  }
  const fallbackGroupId = groups[0].id;

  const subjects: Subject[] = [];
  const subjectIds = new Set<string>();
  for (const raw of input.subjects) {
    if (!isRecord(raw)) continue;
    if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || subjectIds.has(raw.id)) {
      continue;
    }
    const name = raw.name.trim() || 'Fach';
    let required: 0 | 2 | 4 = raw.requiredCount === 2 || raw.requiredCount === 4 ? raw.requiredCount : 0;
    const explicitGroup: RequirementGroup | null =
      raw.requirementGroup === 'musik-kunst' || raw.requirementGroup === 'naturwissenschaft'
        ? raw.requirementGroup
        : null;
    const isEnglish = raw.id === 's-englisch' || /^englisch$/i.test(name);
    const isMusicOrArt = raw.id === 's-musik' || raw.id === 's-kunst' || /^(musik|kunst)$/i.test(name);
    const isScience = raw.id === 's-biologie' || raw.id === 's-chemie' || raw.id === 's-physik' || /^(biologie|chemie|physik)$/i.test(name);
    const requirementGroup: RequirementGroup | null =
      explicitGroup ??
      (isMusicOrArt ? 'musik-kunst' : isScience ? 'naturwissenschaft' : null);
    // Alte Presets: Englisch war fälschlich Pflichtfach, Musik/Kunst zählten einzeln.
    if (isEnglish && required === 4) required = 0;
    if (requirementGroup === 'musik-kunst' && required === 2) required = 0;
    if (requirementGroup === 'naturwissenschaft' && required === 2) required = 0;
    subjects.push({
      id: raw.id,
      name,
      short:
        typeof raw.short === 'string' && raw.short.trim()
          ? raw.short.trim().slice(0, 6).toUpperCase()
          : name.slice(0, 3).toUpperCase() || 'F',
      icon: typeof raw.icon === 'string' ? raw.icon : 'book',
      color: typeof raw.color === 'string' ? raw.color : '#5B8F2E',
      category: typeof raw.category === 'string' ? raw.category : 'Sonstiges',
      track: asTrack(raw.track),
      requiredCount: required,
      requirementGroup,
      createdAt: asFiniteNumber(raw.createdAt) ?? Date.now(),
    });
    subjectIds.add(raw.id);
  }

  const grades: GradeEntry[] = [];
  const gradeIds = new Set<string>();
  for (const raw of input.grades) {
    if (!isRecord(raw)) continue;
    if (
      typeof raw.id !== 'string' ||
      gradeIds.has(raw.id) ||
      typeof raw.subjectId !== 'string' ||
      !subjectIds.has(raw.subjectId) ||
      !isHalfYear(raw.halfYear)
    ) {
      continue;
    }
    const points = asFiniteNumber(raw.points);
    if (points === null) continue;
    const weight = asFiniteNumber(raw.weight) ?? 1;
    grades.push({
      id: raw.id,
      subjectId: raw.subjectId,
      halfYear: raw.halfYear,
      groupId:
        typeof raw.groupId === 'string' && groupIds.has(raw.groupId) ? raw.groupId : fallbackGroupId,
      points: Math.max(0, Math.min(15, Math.round(points))),
      weight: Math.max(0.5, Math.min(10, weight)),
      note: typeof raw.note === 'string' ? raw.note.slice(0, 160) : '',
      date: typeof raw.date === 'string' ? raw.date : '',
      createdAt: asFiniteNumber(raw.createdAt) ?? Date.now(),
    });
    gradeIds.add(raw.id);
  }

  const rawExams = isRecord(input.exams) ? input.exams : {};
  const exams = createEmptyExams();
  for (const role of EXAM_ROLES) {
    const raw = rawExams[role];
    if (!isRecord(raw)) continue;
    const subjectId =
      typeof raw.subjectId === 'string' && subjectIds.has(raw.subjectId) ? raw.subjectId : null;
    const points = asFiniteNumber(raw.points);
    exams[role as ExamRole] = {
      subjectId,
      points:
        points !== null && Number.isInteger(points) && points >= 0 && points <= 15 ? points : null,
    };
  }

  const rawSettings = input.settings;
  const theme =
    rawSettings.theme === 'dark' || rawSettings.theme === 'system' || rawSettings.theme === 'light'
      ? rawSettings.theme
      : 'light';
  const decimals = rawSettings.decimals === 2 ? 2 : 1;
  const goal = asFiniteNumber(rawSettings.goalGrade);
  const rawName =
    typeof rawSettings.profileName === 'string' ? rawSettings.profileName.trim().slice(0, 80) : '';
  const profileName = /^mein profil$/i.test(rawName) ? '' : rawName;
  const settings: Settings = {
    theme,
    decimals,
    profileName,
    school: typeof rawSettings.school === 'string' ? rawSettings.school.slice(0, 120) : '',
    abiYear:
      typeof rawSettings.abiYear === 'string' && rawSettings.abiYear.trim()
        ? rawSettings.abiYear.slice(0, 8)
        : '2027',
    goalGrade: goal !== null ? Math.max(1, Math.min(4, Math.round(goal * 10) / 10)) : 2.0,
  };

  const weightMode: WeightMode =
    input.weightMode === 'double' || input.weightMode === 'single' || input.weightMode === 'auto'
      ? input.weightMode
      : 'auto';
  const manualSelection = Array.isArray(input.manualSelection)
    ? input.manualSelection.filter((key): key is string => typeof key === 'string')
    : null;
  // Ohne Namen gilt die Begrüßung als offen; alte Backups mit Namen bleiben direkt nutzbar.
  const onboardingDone = profileName !== '' && input.onboardingDone !== false;

  return {
    version: 1,
    onboardingDone,
    subjects,
    groups,
    grades,
    exams,
    weightMode,
    manualSelection,
    settings,
    activeHalfYear: isHalfYear(input.activeHalfYear) ? input.activeHalfYear : 'Q1',
  };
}

export function loadData(): AppData {
  // Jeder Schlüssel wird einzeln gelesen: Ungültige neue Daten dürfen die Migration
  // gültiger alter Daten nicht verhindern.
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const normalized = normalizeData(JSON.parse(raw));
      if (normalized) {
        try {
          window.localStorage.removeItem(LEGACY_STORAGE_KEY);
        } catch {
          // Ein liegen gebliebener Alt-Schlüssel ist unkritisch.
        }
        return normalized;
      }
    }
  } catch {
    // Ungültiges JSON oder blockierter Speicher: alten Schlüssel versuchen.
  }
  try {
    const raw = window.localStorage.getItem(LEGACY_STORAGE_KEY);
    if (raw) {
      const normalized = normalizeData(JSON.parse(raw));
      if (normalized) {
        if (saveData(normalized)) {
          try {
            window.localStorage.removeItem(LEGACY_STORAGE_KEY);
          } catch {
            // Der alte Schlüssel bleibt dann liegen und wird beim nächsten Laden überschrieben.
          }
        }
        return normalized;
      }
    }
  } catch {
    // Auch der alte Schlüssel ist unlesbar – dann startet die App im Standardzustand.
  }
  return createInitialData();
}

export function saveData(data: AppData): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    // Speichern ist optional; die App bleibt in diesem Fall nur für die Sitzung erhalten.
    return false;
  }
}

/** Merkt sich, dass der lokale Stand noch nicht in der Cloud gespeichert ist. */
export function markPendingData(): void {
  try {
    window.localStorage.setItem(PENDING_STORAGE_KEY, '1');
  } catch {
    // Speicher blockiert – dann gibt es auch nichts zu merken.
  }
}

/** Liest unbestätigte lokale Änderungen, die nach einem Fehler noch in die Cloud müssen. */
export function loadPendingData(): AppData | null {
  try {
    if (window.localStorage.getItem(PENDING_STORAGE_KEY) !== '1') return null;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return normalizeData(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearPendingData(): void {
  try {
    window.localStorage.removeItem(PENDING_STORAGE_KEY);
  } catch {
    // Speicher blockiert – dann gibt es auch nichts zu entfernen.
  }
}

export function clearStoredData(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.localStorage.removeItem(PENDING_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_STORAGE_KEY);
  } catch {
    // Speicher blockiert – dann gibt es auch nichts zu löschen.
  }
}
