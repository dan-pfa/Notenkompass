import { describe, expect, test } from 'bun:test';
import {
  buildAbiPlan,
  buildForecast,
  computeBlockIResult,
  getGroupRemovalBlockReason,
  gradeFromTotal,
  minTotalForGrade,
} from '../src/lib/abi';
import { createInitialData } from '../src/lib/storage';
import { HALF_YEARS, type AppData, type HalfYear } from '../src/types';
import { createDemoData } from './fixture';

function setCourse(data: AppData, subjectId: string, halfYear: HalfYear, points: number) {
  data.grades.push({
    id: `e-${subjectId}-${halfYear}-${data.grades.length}`,
    subjectId,
    halfYear,
    groupId: data.groups[0].id,
    points,
    weight: 1,
    note: '',
    date: '',
    createdAt: data.grades.length + 1,
  });
}

function fillHalfYears(data: AppData, pointsByHalfYear: Partial<Record<HalfYear, number>>) {
  for (const subject of data.subjects) {
    for (const halfYear of HALF_YEARS) {
      const points = pointsByHalfYear[halfYear];
      if (points !== undefined) setCourse(data, subject.id, halfYear, points);
    }
  }
}

describe('Abitur Sachsen-Anhalt – Beispielprofil', () => {
  const plan = buildAbiPlan(createDemoData());

  test('wählt 40 Ergebnisse automatisch aus', () => {
    expect(plan.blockI.simpleCount).toBe(40);
    expect(plan.blockI.excludedCount).toBe(4);
    expect(plan.isManual).toBe(false);
  });

  test('rechnet Block I mit und ohne Doppelgewichtung korrekt', () => {
    expect(plan.blockISingle.points).toBe(439);
    expect(plan.blockIDouble.points).toBe(448);
    expect(plan.weightUsed).toBe('double');
    expect(plan.blockI.underCount).toBe(0);
    expect(plan.blockI.underLimit).toBe(9);
    expect(plan.blockISingle.underLimit).toBe(8);
    expect(plan.blockIDouble.underLimit).toBe(9);
  });

  test('rechnet Block II und die Gesamtnote korrekt', () => {
    expect(plan.blockII.total).toBe(216);
    expect(plan.total).toBe(664);
    expect(plan.grade).toBe(1.9);
    expect(plan.passed).toBe(true);
    expect(plan.complete).toBe(true);
  });

  test('alle Bestehensregeln sind erfüllt', () => {
    expect(plan.checks.every((check) => check.status === 'ok')).toBe(true);
    const excluded = plan.checks.find((check) => check.id === 'excluded')!;
    expect(excluded.detail).toBe('4 von mindestens 2 · 44 belegt');
  });

  test('Zielplaner rechnet die fehlenden Punkte', () => {
    expect(plan.target.requiredTotal).toBe(643);
    expect(plan.target.missing).toBe(0);
    expect(plan.target.buffer).toBe(21);
    expect(plan.target.neededBlockII).toBe(195);
    expect(plan.target.achieved).toBe(true);
    expect(plan.targetReached).toBe(true);
    expect(plan.target.reachable).toBe(true);
  });
});

describe('KMK-Notentabelle', () => {
  test('Grenzwerte stimmen', () => {
    expect(gradeFromTotal(823)).toBe(1.0);
    expect(gradeFromTotal(822)).toBe(1.1);
    expect(gradeFromTotal(643)).toBe(2.0);
    expect(gradeFromTotal(642)).toBe(2.1);
    expect(gradeFromTotal(661)).toBe(1.9);
    expect(gradeFromTotal(664)).toBe(1.9);
    expect(gradeFromTotal(300)).toBe(4.0);
    expect(gradeFromTotal(299)).toBeNull();
    expect(minTotalForGrade(2.0)).toBe(643);
    expect(minTotalForGrade(1.0)).toBe(823);
    expect(minTotalForGrade(4.0)).toBe(300);
  });
});

describe('Regeln und Sonderfälle', () => {
  test('leeres Profil ist unvollständig, nicht durchgefallen', () => {
    const plan = buildAbiPlan(createInitialData());
    expect(plan.complete).toBe(false);
    expect(plan.passed).toBeNull();
    expect(plan.grade).toBeNull();
    expect(plan.blockI.simpleCount).toBe(0);
  });

  test('doppelte Prüfungsfächer werden erkannt', () => {
    const data = createDemoData();
    data.exams.P3.subjectId = data.exams.P1.subjectId;
    const plan = buildAbiPlan(data);
    expect(plan.blockII.distinct).toBe(false);
    expect(plan.passed).toBe(false);
    expect(plan.blockII.issues.some((issue) => issue.text.includes('eigenes Fach'))).toBe(true);
  });

  test('0 Punkte in einer schriftlichen Prüfung führt zum Nichtbestehen', () => {
    const data = createDemoData();
    data.exams.P3.points = 0;
    const plan = buildAbiPlan(data);
    expect(plan.passed).toBe(false);
    expect(plan.blockII.issues.some((issue) => issue.text.includes('mindestens 1 Punkt'))).toBe(
      true,
    );
  });

  test('0 Punkte in Block I sind nicht zulässig', () => {
    const data = createDemoData();
    data.subjects.find((subject) => subject.id === 's-geografie')!.requiredCount = 4;
    data.grades
      .filter((grade) => grade.subjectId === 's-geografie' && grade.halfYear === 'Q1')
      .forEach((grade) => {
        grade.points = 0;
      });
    const plan = buildAbiPlan(data);
    expect(plan.blockI.zeroCount).toBeGreaterThan(0);
    expect(plan.blockI.issues.some((issue) => issue.text.includes('0 Punkte'))).toBe(true);
    expect(plan.passed).toBe(false);
  });

  test('ohne Doppelgewichtung sinkt Block I auf 439', () => {
    const data = createDemoData();
    data.weightMode = 'single';
    const plan = buildAbiPlan(data);
    expect(plan.blockI.points).toBe(439);
    expect(plan.total).toBe(655);
    expect(plan.grade).toBe(2.0);
  });

  test('eA-Fächer unter dem Schnitt werden automatisch nicht doppelt gewichtet', () => {
    const data = createDemoData();
    data.grades
      .filter((grade) => grade.subjectId === 's-englisch' || grade.subjectId === 's-biologie')
      .forEach((grade) => {
        grade.points =
          grade.groupId === 'g-klausur' ? 2 : grade.groupId === 'g-test' ? 1 : 3;
      });
    const plan = buildAbiPlan(data);
    expect(plan.blockISingle.valid).toBe(true);
    // Doppelt gewichtet entstehen zu viele Unterkurse – das ist nicht zulässig.
    expect(plan.blockIDouble.valid).toBe(false);
    expect(plan.weightUsed).toBe('single');
    expect(plan.blockI.points).toBe(plan.blockISingle.points);
  });

  test('manuelle Auswahl unter 36 Ergebnissen bleibt unvollständig', () => {
    const data = createDemoData();
    data.manualSelection = [];
    const plan = buildAbiPlan(data);
    expect(plan.isManual).toBe(true);
    expect(plan.blockI.simpleCount).toBe(0);
    expect(plan.blockI.points).toBeNull();
    expect(plan.blockI.earnedPoints).toBe(0);
    expect(plan.total).toBe(216);
    expect(plan.blockI.issues.some((issue) => issue.text.includes('Noch 36'))).toBe(true);
    expect(plan.complete).toBe(false);
    expect(plan.passed).toBeNull();
  });
});

describe('Block-I-Prüfung, Gesamtpunktzahl und Zielplaner', () => {
  test('unter 36 Ergebnissen gibt es keine gültige Block-I-Punktzahl, aber eingebrachte Punkte', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 15, Q2: 15 });
    const plan = buildAbiPlan(data);
    expect(plan.blockI.simpleCount).toBe(24);
    expect(plan.blockI.excludedCount).toBe(0);
    expect(plan.blockI.points).toBeNull();
    expect(plan.blockI.earnedPoints).toBe(360);
    expect(plan.currentBlockIPoints).toBe(360);
    expect(plan.total).toBe(360);
    expect(plan.target.requiredTotal).toBe(643);
    expect(plan.target.missing).toBe(283);
    expect(plan.target.blockIReady).toBe(false);
    expect(plan.targetReached).toBe(false);
    expect(plan.grade).toBeNull();
    expect(plan.complete).toBe(false);
    expect(plan.checks.find((check) => check.id === 'block1')!.status).toBe('warn');
    expect(plan.checks.find((check) => check.id === 'block1')!.detail).toContain('360 P bisher');
    expect(plan.checks.find((check) => check.id === 'under')!.status).toBe('warn');
    expect(plan.checks.find((check) => check.id === 'overall')!.status).toBe('warn');
  });

  test('eine einzelne Note erscheint im aktuellen Stand', () => {
    const data = createInitialData();
    setCourse(data, 's-englisch', 'Q1', 11);
    const plan = buildAbiPlan(data);
    expect(plan.blockI.simpleCount).toBe(1);
    expect(plan.blockI.points).toBeNull();
    expect(plan.blockI.earnedPoints).toBe(11);
    expect(plan.total).toBe(11);
    expect(plan.target.missing).toBe(632);
    expect(plan.target.blockIReady).toBe(false);
    expect(plan.targetReached).toBe(false);
    expect(plan.complete).toBe(false);
  });

  test('fehlende Punkte richten sich nach der Wunschnote', () => {
    const data = createInitialData();
    setCourse(data, 's-englisch', 'Q1', 10);
    data.settings.goalGrade = 1.0;
    const plan = buildAbiPlan(data);
    expect(plan.target.requiredTotal).toBe(823);
    expect(plan.target.missing).toBe(813);
  });

  test('mehr Noten erhöhen den aktuellen Stand und senken die Lücke monoton', () => {
    const data = createInitialData();
    data.subjects = data.subjects.slice(0, 10);
    const keys = data.subjects.flatMap((subject) =>
      HALF_YEARS.map((halfYear) => [subject.id, halfYear] as const),
    );
    const add = (count: number) => {
      for (const [subjectId, halfYear] of keys.slice(0, count)) {
        if (!data.grades.some((grade) => grade.subjectId === subjectId && grade.halfYear === halfYear)) {
          setCourse(data, subjectId, halfYear, 10);
        }
      }
      return buildAbiPlan(data);
    };
    const p35 = add(35);
    expect(p35.total).toBe(350);
    expect(p35.target.missing).toBe(293);
    expect(p35.blockI.points).toBeNull();
    const p36 = add(36);
    expect(p36.total).toBe(360);
    expect(p36.target.missing).toBe(283);
    expect(p36.blockI.points).toBeNull();
    const p37 = add(37);
    expect(p37.total).toBe(370);
    expect(p37.target.missing).toBe(273);
    expect(p37.blockI.points).toBeNull();
    const p38 = add(38);
    expect(p38.blockI.simpleCount).toBe(36);
    expect(p38.blockI.excludedCount).toBe(2);
    expect(p38.blockI.points).toBe(400);
    expect(p38.total).toBe(400);
    expect(p38.target.missing).toBe(243);
  });

  test('unter 36 Ergebnissen zählen alle erfassten Noten monoton', () => {
    const data = createInitialData();
    setCourse(data, 's-englisch', 'Q1', 11);
    setCourse(data, 's-englisch', 'Q2', 12);
    let plan = buildAbiPlan(data);
    expect(plan.blockI.simpleCount).toBe(2);
    expect(plan.blockI.earnedPoints).toBe(23);
    expect(plan.total).toBe(23);
    setCourse(data, 's-englisch', 'Q3', 13);
    plan = buildAbiPlan(data);
    expect(plan.blockI.simpleCount).toBe(3);
    expect(plan.blockI.excludedCount).toBe(0);
    expect(plan.blockI.earnedPoints).toBe(36);
    expect(plan.total).toBe(36);
    expect(plan.currentBlockIPoints).toBe(36);
    expect(plan.hasAnyResults).toBe(true);
  });

  test('Auto-Auswahl lässt bei 40 belegten Kursen mindestens zwei außen vor', () => {
    const data = createInitialData();
    data.subjects = data.subjects.filter(
      (subject) => subject.id !== 's-informatik' && subject.id !== 's-religion',
    );
    const lowIds = new Set(['s-mathe', 's-deutsch', 's-geschichte', 's-englisch', 's-musik']);
    for (const subject of data.subjects) {
      for (const halfYear of HALF_YEARS) {
        setCourse(data, subject.id, halfYear, lowIds.has(subject.id) ? 6 : 12);
      }
    }
    const plan = buildAbiPlan(data);
    expect(plan.available.size).toBe(40);
    expect(plan.blockI.simpleCount).toBe(36);
    expect(plan.blockI.excludedCount).toBe(4);
    expect(plan.blockI.points).toBe(373);
    expect(plan.blockI.status).toBe('ok');
  });

  test('36 belegte Ergebnisse: Auto zählt alle 36, Block I bleibt ohne Punktzahl', () => {
    const data = createInitialData();
    data.subjects = data.subjects.slice(0, 9);
    fillHalfYears(data, { Q1: 10, Q2: 10, Q3: 10, Q4: 10 });
    const plan = buildAbiPlan(data);
    expect(plan.available.size).toBe(36);
    expect(plan.blockI.simpleCount).toBe(36);
    expect(plan.blockI.excludedCount).toBe(0);
    expect(plan.blockI.points).toBeNull();
    expect(plan.blockI.earnedPoints).toBe(360);
    expect(plan.blockI.status).toBe('warn');
    expect(plan.blockI.issues.some((issue) => issue.text.includes('mindestens 38'))).toBe(true);
    expect(plan.total).toBe(360);
    expect(plan.checks.find((check) => check.id === 'block1')!.status).toBe('warn');

    data.manualSelection = [...plan.available.keys()];
    const manual = buildAbiPlan(data);
    expect(manual.blockI.simpleCount).toBe(36);
    expect(manual.blockI.excludedCount).toBe(0);
    expect(manual.blockI.points).toBeNull();
    expect(manual.blockI.earnedPoints).toBe(360);
    expect(manual.blockI.status).toBe('warn');
    expect(manual.total).toBe(360);
    expect(manual.checks.find((check) => check.id === 'block1')!.status).toBe('warn');
  });

  test('37 belegte Ergebnisse: Auto zählt alle 37; 36 eingebrachte sind ein Regelverstoß', () => {
    const data = createInitialData();
    data.subjects = data.subjects.slice(0, 10);
    for (const subject of data.subjects.slice(0, 9)) {
      for (const halfYear of HALF_YEARS) setCourse(data, subject.id, halfYear, 10);
    }
    setCourse(data, 's-sport', 'Q1', 10);
    const plan = buildAbiPlan(data);
    expect(plan.available.size).toBe(37);
    expect(plan.blockI.simpleCount).toBe(37);
    expect(plan.blockI.excludedCount).toBe(0);
    expect(plan.blockI.points).toBeNull();
    expect(plan.blockI.earnedPoints).toBe(370);
    expect(plan.blockI.status).toBe('warn');
    expect(plan.blockI.issues.some((issue) => issue.text.includes('mindestens 38'))).toBe(true);
    expect(plan.total).toBe(370);

    data.manualSelection = [...plan.available.keys()].slice(0, 36);
    const manual = buildAbiPlan(data);
    expect(manual.blockI.simpleCount).toBe(36);
    expect(manual.blockI.excludedCount).toBe(1);
    expect(manual.blockI.points).toBeNull();
    expect(manual.blockI.status).toBe('fail');
    expect(manual.blockI.issues.some((issue) => issue.level === 'fail')).toBe(true);
    expect(manual.checks.find((check) => check.id === 'block1')!.status).toBe('fail');
    expect(manual.blockI.earnedPoints).toBe(360);
    expect(manual.total).toBe(360);
  });

  test('38 belegte Ergebnisse: 36 eingebrachte, zwei außerhalb, Block I zählt', () => {
    const data = createInitialData();
    data.subjects = data.subjects.slice(0, 10);
    for (const subject of data.subjects.slice(0, 9)) {
      for (const halfYear of HALF_YEARS) setCourse(data, subject.id, halfYear, 10);
    }
    setCourse(data, 's-sport', 'Q1', 10);
    setCourse(data, 's-sport', 'Q2', 10);
    const plan = buildAbiPlan(data);
    expect(plan.available.size).toBe(38);
    expect(plan.blockI.simpleCount).toBe(36);
    expect(plan.blockI.excludedCount).toBe(2);
    expect(plan.blockI.points).toBe(400);
    expect(plan.blockI.status).toBe('ok');
    expect(plan.checks.find((check) => check.id === 'block1')!.status).toBe('ok');
    expect(plan.target.neededBlockII).toBe(243);
  });

  test('Gesamtprüfung bleibt offen, solange Prüfungsergebnisse fehlen', () => {
    const data = createDemoData();
    data.exams.P5.points = null;
    const plan = buildAbiPlan(data);
    expect(plan.blockI.points).toBe(448);
    expect(plan.blockII.total).toBe(168);
    expect(plan.complete).toBe(false);
    expect(plan.grade).toBeNull();
    expect(plan.checks.find((check) => check.id === 'block1')!.status).toBe('ok');
    expect(plan.checks.find((check) => check.id === 'block2')!.status).toBe('warn');
    expect(plan.checks.find((check) => check.id === 'three')!.status).toBe('warn');
    expect(plan.checks.find((check) => check.id === 'overall')!.status).toBe('warn');
  });

  test('Zielplaner berücksichtigt bereits eingetragene Prüfungen', () => {
    const data = createDemoData();
    data.exams.P2.points = null;
    data.exams.P3.points = null;
    data.exams.P4.points = null;
    data.exams.P5.points = null;
    const plan = buildAbiPlan(data);
    expect(plan.blockI.points).toBe(448);
    expect(plan.blockII.total).toBe(44);
    expect(plan.target.neededBlockII).toBe(195);
    expect(plan.target.blockIIPoints).toBe(44);
    expect(plan.target.openExams).toBe(4);
    expect(plan.target.neededExamSum).toBe(38);
    expect(plan.target.neededExamAverage).toBeCloseTo(9.5, 5);
    expect(plan.target.reachable).toBe(true);
  });
});

describe('Pflichtbereiche nach OberStV', () => {
  const includedFor = (keys: Set<string>, subjectId: string) =>
    HALF_YEARS.filter((halfYear) => keys.has(`${subjectId}:${halfYear}`)).length;

  test('Standard-Presets: Englisch optional, Musik/Kunst 2 HJ, Naturwissenschaft 4 HJ', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 10, Q2: 10, Q3: 10, Q4: 10 });
    const plan = buildAbiPlan(data);
    expect(plan.available.size).toBe(48);
    expect(plan.blockI.simpleCount).toBe(36);
    expect(plan.blockI.points).toBe(400);
    expect(plan.blockI.status).toBe('ok');
    expect(includedFor(plan.includedKeys, 's-musik')).toBe(2);
    const completeSciences = ['s-physik', 's-chemie'].filter(
      (id) => includedFor(plan.includedKeys, id) === 4,
    );
    expect(completeSciences).toHaveLength(1);
    expect(plan.blockI.issues).toEqual([]);
  });

  test('Englisch ist kein Pflichtfach und wird nicht automatisch eingebracht', () => {
    const data = createInitialData();
    for (const subject of data.subjects) {
      for (const halfYear of HALF_YEARS) {
        setCourse(data, subject.id, halfYear, subject.id === 's-englisch' ? 5 : 10);
      }
    }
    const plan = buildAbiPlan(data);
    expect(plan.blockI.simpleCount).toBe(36);
    expect(plan.blockI.points).toBe(400);
    expect(plan.blockI.status).toBe('ok');
    expect(includedFor(plan.includedKeys, 's-englisch')).toBe(0);
    expect(plan.blockI.issues).toEqual([]);
  });

  test('Musik oder Kunst: zwei Halbjahre zählen wahlweise aus einem der Fächer', () => {
    const data = createInitialData();
    data.subjects.push({
      id: 's-kunst',
      name: 'Kunst',
      short: 'KU',
      icon: 'palette',
      color: '#D9654A',
      category: 'Kunst & Sport',
      track: 'WPF',
      requiredCount: 0,
      requirementGroup: 'musik-kunst',
      createdAt: 13,
    });
    for (const subject of data.subjects) {
      for (const halfYear of HALF_YEARS) {
        const points = subject.id === 's-kunst' ? 14 : subject.id === 's-musik' ? 5 : 10;
        setCourse(data, subject.id, halfYear, points);
      }
    }
    const plan = buildAbiPlan(data);
    expect(plan.blockI.status).toBe('ok');
    expect(includedFor(plan.includedKeys, 's-musik')).toBe(0);
    expect(includedFor(plan.includedKeys, 's-kunst')).toBeGreaterThanOrEqual(2);
  });

  test('Musik oder Kunst: gemischte Halbjahre aus beiden Fächern erfüllen die Pflicht nicht', () => {
    const data = createInitialData();
    data.subjects.push({
      id: 's-kunst',
      name: 'Kunst',
      short: 'KU',
      icon: 'palette',
      color: '#D9654A',
      category: 'Kunst & Sport',
      track: 'WPF',
      requiredCount: 0,
      requirementGroup: 'musik-kunst',
      createdAt: 13,
    });
    fillHalfYears(data, { Q1: 10, Q2: 10, Q3: 10, Q4: 10 });
    const plan = buildAbiPlan(data);
    const isGroup = (key: string) => key.startsWith('s-musik:') || key.startsWith('s-kunst:');
    const mixed = new Set(plan.autoIncludedKeys);
    const groupKeys = [...mixed].filter(isGroup);
    expect(groupKeys.length).toBeGreaterThanOrEqual(2);
    const replacements = [...plan.available.keys()].filter(
      (key) => !mixed.has(key) && !isGroup(key),
    );
    for (const key of groupKeys) {
      mixed.delete(key);
      mixed.add(replacements.shift() as string);
    }
    mixed.add('s-musik:Q1');
    mixed.add('s-kunst:Q1');
    const removable = [...mixed].filter(
      (key) =>
        !isGroup(key) &&
        !key.startsWith('s-mathe:') &&
        !key.startsWith('s-deutsch:') &&
        !key.startsWith('s-geschichte:') &&
        !key.startsWith('s-physik:') &&
        !key.startsWith('s-chemie:'),
    );
    for (let index = 0; index < 2; index++) mixed.delete(removable[index]);
    const result = computeBlockIResult(data, plan.available, mixed, false);
    expect(result.simpleCount).toBe(plan.autoIncludedKeys.size);
    expect(result.valid).toBe(false);
    expect(
      result.issues.some(
        (issue) => issue.level === 'fail' && issue.text.includes('Musik oder Kunst'),
      ),
    ).toBe(true);
  });

  test('Musik oder Kunst: ohne zwei eingebrachte Halbjahre ist Block I ungültig', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 10, Q2: 10, Q3: 10, Q4: 10 });
    const plan = buildAbiPlan(data);
    const musicKeys = [...plan.autoIncludedKeys].filter((key) => key.startsWith('s-musik:'));
    expect(musicKeys).toHaveLength(2);
    expect(getGroupRemovalBlockReason(data, plan.includedKeys, musicKeys[0])).toContain(
      'Musik oder Kunst',
    );

    const broken = new Set(plan.autoIncludedKeys);
    broken.delete(musicKeys[0]);
    const extra = [...plan.available.keys()].find(
      (key) =>
        !broken.has(key) &&
        !key.startsWith('s-musik:') &&
        !key.startsWith('s-physik:') &&
        !key.startsWith('s-chemie:'),
    );
    expect(extra).toBeDefined();
    broken.add(extra as string);
    const result = computeBlockIResult(data, plan.available, broken, false);
    expect(result.simpleCount).toBe(36);
    expect(result.valid).toBe(false);
    expect(
      result.issues.some(
        (issue) => issue.level === 'fail' && issue.text.includes('Musik oder Kunst'),
      ),
    ).toBe(true);
  });

  test('Naturwissenschaft: Auto wählt das beste Fach mit vier Halbjahren', () => {
    const data = createInitialData();
    for (const subject of data.subjects) {
      for (const halfYear of HALF_YEARS) {
        setCourse(data, subject.id, halfYear, subject.id === 's-chemie' ? 12 : 10);
      }
    }
    const plan = buildAbiPlan(data);
    expect(plan.blockI.status).toBe('ok');
    expect(includedFor(plan.includedKeys, 's-chemie')).toBe(4);
    expect(includedFor(plan.includedKeys, 's-physik')).toBeLessThan(4);
  });

  test('Naturwissenschaft: manuelle Auswahl ohne vier Halbjahre ist ein Regelverstoß', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 10, Q2: 10, Q3: 10, Q4: 10 });
    const plan = buildAbiPlan(data);
    expect(getGroupRemovalBlockReason(data, plan.includedKeys, 's-physik:Q4')).toContain(
      'Naturwissenschaft',
    );
    const broken = new Set(plan.autoIncludedKeys);
    broken.delete('s-physik:Q4');
    const extra = [...plan.available.keys()].find(
      (key) =>
        !broken.has(key) &&
        !key.startsWith('s-physik:') &&
        !key.startsWith('s-chemie:'),
    );
    expect(extra).toBeDefined();
    broken.add(extra as string);
    const result = computeBlockIResult(data, plan.available, broken, false);
    expect(result.simpleCount).toBe(36);
    expect(result.excludedCount).toBe(12);
    expect(result.valid).toBe(false);
    expect(
      result.issues.some(
        (issue) =>
          issue.level === 'fail' &&
          issue.text.includes('Naturwissenschaft muss mit allen vier Halbjahren'),
      ),
    ).toBe(true);
  });

  test('Naturwissenschaft: fehlende Halbjahre ergeben einen Hinweis, die Prognose rechnet weiter', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 10 });
    const plan = buildAbiPlan(data);
    expect(
      plan.blockI.issues.some(
        (issue) =>
          issue.level === 'warn' && issue.text.includes('Naturwissenschaft') && issue.text.includes('1 von 4'),
      ),
    ).toBe(true);
    const forecast = buildForecast(data)!;
    expect(forecast).not.toBeNull();
    expect(forecast.blockI.points).toBe(400);
    expect(forecast.total).toBe(600);
    expect(forecast.grade).toBe(2.3);
    expect(forecast.passed).toBe(true);
  });
});

describe('Prognose nach aktuellem Stand', () => {
  test('vollständiges Profil: Prognose entspricht dem tatsächlichen Ergebnis', () => {
    const data = createDemoData();
    const plan = buildAbiPlan(data);
    const forecast = buildForecast(data)!;
    expect(forecast).not.toBeNull();
    expect(forecast.projectedCount).toBe(0);
    expect(forecast.blockII.projectedExams).toBe(0);
    expect(forecast.blockI.points).toBe(plan.blockI.points);
    expect(forecast.blockII.total).toBe(plan.blockII.total);
    expect(forecast.total).toBe(plan.total);
    expect(forecast.grade).toBe(plan.grade);
    expect(forecast.passed).toBe(true);
  });

  test('fehlende Halbjahre und Prüfungen werden mit dem aktuellen Schnitt hochgerechnet', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 10 });
    const forecast = buildForecast(data)!;
    expect(forecast.realCount).toBe(12);
    expect(forecast.projectedCount).toBe(36);
    expect(forecast.currentAverage).toBe(10);
    expect(forecast.trendPerHalfYear).toBe(0);
    expect(forecast.courses.get('s-deutsch:Q4')?.points).toBe(10);
    expect(forecast.blockI.simpleCount).toBe(36);
    expect(forecast.blockI.points).toBe(400);
    expect(forecast.blockII.total).toBe(200);
    expect(forecast.blockII.projectedExams).toBe(5);
    expect(forecast.total).toBe(600);
    expect(forecast.grade).toBe(2.3);
    expect(forecast.passed).toBe(true);
  });

  test('Entwicklungsweg: steigende Noten verbessern die Prognose', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 8, Q2: 12 });
    const forecast = buildForecast(data)!;
    expect(forecast.trendPerHalfYear).toBeCloseTo(4, 5);
    expect(forecast.courses.get('s-deutsch:Q4')?.points).toBe(15);
    expect(forecast.courses.get('s-mathe:Q3')?.points).toBe(15);
    expect(forecast.courses.get('s-mathe:Q4')?.points).toBe(15);
    expect(forecast.blockI.points).toBe(542);
    expect(forecast.blockII.total).toBe(300);
    expect(forecast.total).toBe(842);
    expect(forecast.grade).toBe(1.0);
    expect(forecast.passed).toBe(true);
  });

  test('fachspezifischer Trend und eingetragene Prüfungen fließen ein', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 10 });
    data.grades = data.grades.map((grade) =>
      grade.subjectId === 's-mathe' ? { ...grade, points: grade.halfYear === 'Q1' ? 8 : 12 } : grade,
    );
    setCourse(data, 's-mathe', 'Q2', 12);
    data.exams.P1 = { subjectId: 's-mathe', points: 14 };
    const forecast = buildForecast(data)!;
    expect(forecast.courses.get('s-mathe:Q1')?.points).toBe(8);
    expect(forecast.courses.get('s-mathe:Q2')?.points).toBe(12);
    expect(forecast.courses.get('s-mathe:Q3')?.points).toBe(15);
    expect(forecast.courses.get('s-mathe:Q4')?.points).toBe(15);
    expect(forecast.courses.get('s-deutsch:Q2')?.points).toBe(12);
    const p1 = forecast.blockII.exams.find((exam) => exam.role === 'P1')!;
    expect(p1.source).toBe('entered');
    expect(p1.points).toBe(14);
    expect(forecast.blockII.projectedExams).toBe(4);
    const commonQ4 = forecast.courses.get('s-deutsch:Q4')?.points;
    expect(forecast.blockII.total).toBe(14 * 4 + 4 * (commonQ4 ?? 0) * 4);
  });

  test('Prognose funktioniert mit Musik/Kunst als Alternative und Standard-Presets', () => {
    const data = createInitialData();
    data.subjects.push({
      id: 's-kunst',
      name: 'Kunst',
      short: 'KU',
      icon: 'palette',
      color: '#D9654A',
      category: 'Kunst & Sport',
      track: 'WPF',
      requiredCount: 0,
      requirementGroup: 'musik-kunst',
      createdAt: 13,
    });
    fillHalfYears(data, { Q1: 10 });
    const forecast = buildForecast(data)!;
    expect(forecast).not.toBeNull();
    expect(forecast.realCount).toBe(13);
    expect(forecast.blockI.points).toBe(400);
    expect(forecast.total).toBe(600);
    expect(forecast.grade).toBe(2.3);
    expect(forecast.passed).toBe(true);
    expect(forecast.blockI.issues.some((issue) => issue.level === 'fail')).toBe(false);
  });

  test('ohne Noten gibt es keine Prognose – auch nicht mit Prüfungspunkten', () => {
    expect(buildForecast(createInitialData())).toBeNull();
    const data = createInitialData();
    data.exams.P1 = { subjectId: 's-mathe', points: 12 };
    expect(buildForecast(data)).toBeNull();
  });

  test('Prüfungspunkte ohne Prüfungsfach zählen weder in Block II noch als eingetragene Prüfung', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 10 });
    data.exams.P1 = { subjectId: null, points: 15 };
    const plan = buildAbiPlan(data);
    const forecast = buildForecast(data)!;
    expect(plan.blockII.total).toBe(0);
    expect(plan.blockII.missing).toBe(5);
    const p1 = forecast.blockII.exams.find((exam) => exam.role === 'P1')!;
    expect(p1.source).toBe('average');
    expect(p1.points).toBe(10);
    expect(forecast.blockII.projectedExams).toBe(5);
    expect(forecast.blockII.total).toBe(200);
  });

  test('zu wenige Fächer: Prognose ist nicht berechenbar', () => {
    const data = createInitialData();
    data.subjects = data.subjects.slice(0, 8);
    fillHalfYears(data, { Q1: 10 });
    const forecast = buildForecast(data)!;
    expect(forecast.blockI.points).toBeNull();
    expect(forecast.passed).toBeNull();
    expect(forecast.grade).toBeNull();
  });

  test('Prognose mit 36 Kursen: Block I bleibt ohne Punktzahl', () => {
    const data = createInitialData();
    data.subjects = data.subjects.slice(0, 9);
    fillHalfYears(data, { Q1: 10 });
    const forecast = buildForecast(data)!;
    expect(forecast.blockI.simpleCount).toBe(36);
    expect(forecast.blockI.excludedCount).toBe(0);
    expect(forecast.blockI.points).toBeNull();
    expect(forecast.passed).toBeNull();
    expect(forecast.grade).toBeNull();
  });

  test('Punktestände bleiben tatsächlich, die Prognose steht getrennt daneben', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 8, Q2: 12 });
    data.exams.P1 = { subjectId: 's-mathe', points: 14 };
    const plan = buildAbiPlan(data);
    const forecast = buildForecast(data)!;
    expect(plan.blockI.points).toBeNull();
    expect(plan.blockI.simpleCount).toBe(24);
    expect(plan.blockI.earnedPoints).toBe(240);
    expect(plan.currentBlockIPoints).toBe(240);
    expect(plan.blockII.total).toBe(56);
    expect(plan.total).toBe(296);
    expect(plan.target.missing).toBe(347);
    expect(plan.target.achieved).toBe(false);
    expect(plan.target.blockIReady).toBe(false);
    expect(plan.targetReached).toBe(false);
    expect(forecast.blockII.total).toBeGreaterThan(plan.blockII.total);
    expect(forecast.total).toBeGreaterThan(plan.total);
    expect(forecast.projectedCount).toBe(24);
  });

  test('vollständiges, nicht bestandenes Profil behält den Punktestand', () => {
    const data = createDemoData();
    data.exams.P3.points = 0;
    const plan = buildAbiPlan(data);
    expect(plan.complete).toBe(true);
    expect(plan.passed).toBe(false);
    expect(plan.grade).toBeNull();
    expect(plan.hasAnyResults).toBe(true);
    expect(plan.currentBlockIPoints).toBe(plan.blockI.points);
    expect(plan.total).toBe(628);
    expect(plan.target.missing).toBe(15);
    expect(plan.target.achieved).toBe(false);
    expect(plan.target.blockIReady).toBe(true);
    expect(plan.targetReached).toBe(false);
  });

  test('Punkteziel ohne Bestehen wird nicht als Ziel erreicht ausgegeben', () => {
    const data = createDemoData();
    data.exams.P1.points = 15;
    data.exams.P2.points = 15;
    data.exams.P3.points = 0;
    data.exams.P4.points = 15;
    data.exams.P5.points = 15;
    const plan = buildAbiPlan(data);
    expect(plan.complete).toBe(true);
    expect(plan.passed).toBe(false);
    expect(plan.total).toBe(688);
    expect(plan.target.achieved).toBe(true);
    expect(plan.target.buffer).toBe(45);
    expect(plan.targetReached).toBe(false);
  });

  test('Punkteziel bei unvollständigem Profil erreicht, aber Abschluss offen', () => {
    const data = createInitialData();
    fillHalfYears(data, { Q1: 15, Q2: 15 });
    data.exams.P1 = { subjectId: 's-mathe', points: 15 };
    data.exams.P2 = { subjectId: 's-physik', points: 15 };
    data.exams.P3 = { subjectId: 's-deutsch', points: 15 };
    data.exams.P4 = { subjectId: 's-geschichte', points: 15 };
    data.exams.P5 = { subjectId: 's-englisch', points: 15 };
    const plan = buildAbiPlan(data);
    expect(plan.total).toBe(660);
    expect(plan.passed).toBeNull();
    expect(plan.target.achieved).toBe(true);
    expect(plan.target.buffer).toBe(17);
    expect(plan.targetReached).toBe(false);
    expect(plan.target.blockIReady).toBe(false);
    expect(plan.target.neededExamSum).toBe(0);
  });

  test('Aktueller Stand mit Doppelgewichtung zählt P1 und P2 doppelt', () => {
    const data = createInitialData();
    data.weightMode = 'double';
    data.manualSelection = ['s-mathe:Q1'];
    setCourse(data, 's-mathe', 'Q1', 10);
    data.exams.P1 = { subjectId: 's-mathe', points: 14 };
    const plan = buildAbiPlan(data);
    expect(plan.blockI.points).toBeNull();
    expect(plan.blockI.weightedCount).toBe(2);
    expect(plan.blockI.earnedPoints).toBe(20);
    expect(plan.total).toBe(76);
  });
});
