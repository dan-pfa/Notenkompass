import { afterEach, describe, expect, test } from 'bun:test';
import {
  clearPendingData,
  clearStoredData,
  createInitialData,
  loadData,
  loadPendingData,
  markPendingData,
  normalizeData,
  saveData,
  STORAGE_KEY,
} from '../src/lib/storage';
import { createDemoData } from './fixture';

const LEGACY_KEY = 'notan-oberstufe:v1';

function installStorage(entries: Record<string, string>): Map<string, string> {
  const store = new Map(Object.entries(entries));
  (globalThis as unknown as { window: unknown }).window = {
    localStorage: {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
      removeItem: (key: string) => void store.delete(key),
    },
  };
  return store;
}

afterEach(() => {
  delete (globalThis as unknown as { window?: unknown }).window;
});

describe('Standardzustand', () => {
  test('ohne Daten: Standardfächer, keine Noten, kein Name', () => {
    installStorage({});
    const data = loadData();
    expect(data.subjects.map((subject) => `${subject.track}:${subject.name}`)).toEqual([
      'LK:Mathematik',
      'LK:Physik',
      'LK:Chemie',
      'GK:Deutsch',
      'GK:Geschichte',
      'GK:Englisch',
      'GK:Spanisch',
      'WPF:Geografie',
      'WPF:Musik',
      'WPF:Sport',
      'WPF:Informatik',
      'WPF:Religion',
    ]);
    expect(data.grades).toEqual([]);
    expect(Object.values(data.exams).every((exam) => exam.subjectId === null && exam.points === null)).toBe(true);
    expect(data.settings.profileName).toBe('');
    expect(data.onboardingDone).toBe(false);
  });

  test('Presets: Englisch ist kein Pflichtfach, Musik/Kunst und Naturwissenschaft sind Pflichtbereiche', () => {
    const data = createInitialData();
    const subject = (id: string) => data.subjects.find((item) => item.id === id)!;
    expect(subject('s-englisch').requiredCount).toBe(0);
    expect(subject('s-englisch').requirementGroup).toBeNull();
    expect(subject('s-musik').requiredCount).toBe(0);
    expect(subject('s-musik').requirementGroup).toBe('musik-kunst');
    expect(subject('s-physik').requirementGroup).toBe('naturwissenschaft');
    expect(subject('s-chemie').requirementGroup).toBe('naturwissenschaft');
    expect(subject('s-mathe').requiredCount).toBe(4);
    expect(subject('s-deutsch').requiredCount).toBe(4);
    expect(subject('s-geschichte').requiredCount).toBe(4);
  });

  test('alte Presets werden migriert: Englisch ohne Pflicht, Musik/Kunst und Naturwissenschaft als Gruppe', () => {
    const data = createInitialData();
    const legacy = data.subjects.map(({ requirementGroup: _group, ...rest }) => {
      if (rest.id === 's-englisch') return { ...rest, requiredCount: 4 };
      if (rest.id === 's-musik') return { ...rest, requiredCount: 2 };
      if (rest.id === 's-kunst') return { ...rest, requiredCount: 2 };
      return rest;
    });
    legacy.push({
      id: 's-kunst',
      name: 'Kunst',
      short: 'KU',
      icon: 'palette',
      color: '#D9654A',
      category: 'Kunst & Sport',
      track: 'WPF',
      requiredCount: 2,
      createdAt: 13,
    } as unknown as (typeof legacy)[number]);
    const normalized = normalizeData({ ...data, subjects: legacy });
    expect(normalized).not.toBeNull();
    const subject = (id: string) => normalized!.subjects.find((item) => item.id === id)!;
    expect(subject('s-englisch').requiredCount).toBe(0);
    expect(subject('s-musik').requiredCount).toBe(0);
    expect(subject('s-musik').requirementGroup).toBe('musik-kunst');
    expect(subject('s-kunst').requiredCount).toBe(0);
    expect(subject('s-kunst').requirementGroup).toBe('musik-kunst');
    expect(subject('s-physik').requirementGroup).toBe('naturwissenschaft');
    expect(subject('s-chemie').requirementGroup).toBe('naturwissenschaft');
  });

  test('alte Beispieldaten werden verworfen', () => {
    const demo = { ...createDemoData(), isDemo: true };
    installStorage({ [STORAGE_KEY]: JSON.stringify(demo) });
    const data = loadData();
    expect(data.grades).toEqual([]);
    expect(data.settings.profileName).toBe('');
    expect(data.subjects).toHaveLength(12);
  });

  test('normalisiert alte Backups mit Namen ohne onboard-Flag', () => {
    const demo = createDemoData() as unknown as Record<string, unknown>;
    delete demo.onboardingDone;
    for (const subject of demo.subjects as Array<Record<string, unknown>>) delete subject.track;
    const normalized = normalizeData(demo);
    expect(normalized).not.toBeNull();
    expect(normalized?.onboardingDone).toBe(true);
    expect(normalized?.subjects[0].track).toBe('GK');
    expect(normalized?.settings.profileName).toBe('Lena Hartmann');
  });

  test('„Mein Profil“ gilt nicht als Name', () => {
    const data = createInitialData();
    data.settings.profileName = 'Mein Profil';
    const normalized = normalizeData(data);
    expect(normalized?.settings.profileName).toBe('');
    expect(normalized?.onboardingDone).toBe(false);
  });

  test('eine fehlende Klausur-Gruppe wird ergänzt', () => {
    const data = createInitialData();
    data.groups = data.groups.filter((group) => group.id !== 'g-klausur');
    const normalized = normalizeData(data);
    expect(normalized?.groups.some((group) => group.id === 'g-klausur')).toBe(true);
  });
});

describe('Lokale Speicherung und Umbenennung', () => {
  test('neuer Schlüssel wird gelesen und Alt-Schlüssel entfernt', () => {
    const fixture = createDemoData();
    fixture.settings.profileName = 'Neu';
    const store = installStorage({
      [STORAGE_KEY]: JSON.stringify(fixture),
      [LEGACY_KEY]: JSON.stringify(createDemoData()),
    });
    expect(loadData().settings.profileName).toBe('Neu');
    expect(store.has(LEGACY_KEY)).toBe(false);
  });

  test('alte Notan-Daten werden zu Notenkompass migriert', () => {
    const legacy = createDemoData();
    legacy.settings.profileName = 'Alt';
    const store = installStorage({ [LEGACY_KEY]: JSON.stringify(legacy) });

    const loaded = loadData();
    expect(loaded.settings.profileName).toBe('Alt');
    expect(store.has(LEGACY_KEY)).toBe(false);
    expect(JSON.parse(store.get(STORAGE_KEY) ?? '{}').settings.profileName).toBe('Alt');
  });

  test('ungültige neue Daten verhindern die Migration nicht', () => {
    const legacy = createDemoData();
    legacy.settings.profileName = 'Gerettet';
    const store = installStorage({
      [STORAGE_KEY]: '{kaputt',
      [LEGACY_KEY]: JSON.stringify(legacy),
    });

    expect(loadData().settings.profileName).toBe('Gerettet');
    expect(store.has(LEGACY_KEY)).toBe(false);
  });

  test('clearStoredData entfernt beide Schlüssel', () => {
    const store = installStorage({
      [STORAGE_KEY]: '{}',
      [LEGACY_KEY]: '{}',
    });
    clearStoredData();
    expect(store.size).toBe(0);
  });

  test('unbestätigte Änderungen bleiben bis zur Bestätigung erhalten', () => {
    installStorage({});
    const data = createDemoData();
    data.settings.profileName = 'Ungespeichert';
    saveData(data);
    markPendingData();
    expect(loadPendingData()?.settings.profileName).toBe('Ungespeichert');
    clearPendingData();
    expect(loadPendingData()).toBeNull();
  });

  test('clearStoredData entfernt auch unbestätigte Änderungen', () => {
    const store = installStorage({});
    saveData(createDemoData());
    markPendingData();
    expect(store.size).toBe(2);
    clearStoredData();
    expect(store.size).toBe(0);
  });

  test('saveData meldet einen vollen oder blockierten Speicher', () => {
    installStorage({});
    (globalThis as unknown as { window: { localStorage: { setItem: () => void } } }).window.localStorage.setItem =
      () => {
        throw new Error('QuotaExceededError');
      };
    expect(saveData(createDemoData())).toBe(false);
  });
});
