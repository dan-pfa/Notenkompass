import { describe, expect, test } from 'bun:test';
import {
  formatGrade,
  formatPoints,
  getHalfYearAverage,
  getSubjectHalfYearStats,
  gradeInfo,
  gradeNumberForPoints,
  roundHalfUp,
  weightedAverage,
} from '../src/lib/grades';
import { createInitialData } from '../src/lib/storage';
import { createDemoData } from './fixture';

describe('15-Punkte-Skala', () => {
  test('alle 16 Notenstufen sind eindeutig', () => {
    expect(gradeInfo(15).label).toBe('1+');
    expect(gradeInfo(14).label).toBe('1');
    expect(gradeInfo(13).label).toBe('1−');
    expect(gradeInfo(12).label).toBe('2+');
    expect(gradeInfo(11).label).toBe('2');
    expect(gradeInfo(10).label).toBe('2−');
    expect(gradeInfo(5).label).toBe('4');
    expect(gradeInfo(1).label).toBe('5−');
    expect(gradeInfo(0).label).toBe('6');
  });

  test('Punkte lassen sich in Noten umrechnen', () => {
    expect(gradeNumberForPoints(14)).toBe(1.0);
    expect(gradeNumberForPoints(13)).toBe(1.3);
    expect(gradeNumberForPoints(12)).toBe(1.7);
    expect(gradeNumberForPoints(11)).toBe(2.0);
    expect(gradeNumberForPoints(10)).toBe(2.3);
    expect(gradeNumberForPoints(0)).toBe(6.0);
    expect(gradeNumberForPoints(15)).toBe(0.7);
  });

  test('Formatierung nutzt deutsches Komma', () => {
    expect(formatPoints(10.5)).toBe('10,5');
    expect(formatPoints(10.5, 2)).toBe('10,50');
    expect(formatGrade(2)).toBe('2,0');
  });

  test('kaufmännisches Runden ab ,5', () => {
    expect(roundHalfUp(10.49)).toBe(10);
    expect(roundHalfUp(10.5)).toBe(11);
    expect(roundHalfUp(10.5000001)).toBe(11);
  });
});

describe('Gewichtung und Fachdurchschnitte', () => {
  test('Gewichtete Noten werden korrekt gemittelt', () => {
    const data = createDemoData();
    const base = {
      subjectId: 's-deutsch',
      halfYear: 'Q1' as const,
      weight: 1,
      note: '',
      date: '',
    };
    const entries = [
      { ...base, id: '1', groupId: 'g-klausur', points: 10, createdAt: 1 },
      { ...base, id: '2', groupId: 'g-muendlich', points: 14, createdAt: 2 },
    ];
    // Generische Gruppen-Gewichtung (2×): (10*2 + 14*1) / 3 = 11,333…
    expect(weightedAverage(entries, data.groups)).toBeCloseTo(34 / 3, 5);
  });

  test('Klausur zählt 40 %, sonstige Leistungen 60 %', () => {
    const data = createInitialData();
    const base = {
      subjectId: 's-deutsch',
      halfYear: 'Q1' as const,
      weight: 1,
      note: '',
      date: '',
    };
    data.grades = [
      { ...base, id: '1', groupId: 'g-klausur', points: 10, createdAt: 1 },
      { ...base, id: '2', groupId: 'g-muendlich', points: 14, createdAt: 2 },
    ];
    // 0,4 × 10 + 0,6 × 14 = 12,4
    expect(getSubjectHalfYearStats(data, 's-deutsch', 'Q1').average).toBeCloseTo(12.4, 5);
  });

  test('Sport gewichtet die Klausur mit 20 %', () => {
    const data = createInitialData();
    const base = {
      subjectId: 's-sport',
      halfYear: 'Q1' as const,
      weight: 1,
      note: '',
      date: '',
    };
    data.grades = [
      { ...base, id: '1', groupId: 'g-klausur', points: 10, createdAt: 1 },
      { ...base, id: '2', groupId: 'g-muendlich', points: 14, createdAt: 2 },
    ];
    // 0,2 × 10 + 0,8 × 14 = 13,2
    expect(getSubjectHalfYearStats(data, 's-sport', 'Q1').average).toBeCloseTo(13.2, 5);
  });

  test('ohne Klausur oder ohne sonstige Leistung zählt der vorhandene Teil', () => {
    const data = createInitialData();
    const base = {
      subjectId: 's-deutsch',
      halfYear: 'Q1' as const,
      weight: 1,
      note: '',
      date: '',
    };
    data.grades = [{ ...base, id: '1', groupId: 'g-klausur', points: 9, createdAt: 1 }];
    expect(getSubjectHalfYearStats(data, 's-deutsch', 'Q1').average).toBe(9);
    data.grades = [{ ...base, id: '2', groupId: 'g-muendlich', points: 12, createdAt: 1 }];
    expect(getSubjectHalfYearStats(data, 's-deutsch', 'Q1').average).toBe(12);
  });

  test('sonstige Leistungen werden untereinander gewichtet', () => {
    const data = createInitialData();
    const base = {
      subjectId: 's-deutsch',
      halfYear: 'Q1' as const,
      weight: 1,
      note: '',
      date: '',
    };
    data.grades = [
      { ...base, id: '1', groupId: 'g-klausur', points: 10, createdAt: 1 },
      { ...base, id: '2', groupId: 'g-muendlich', points: 15, createdAt: 2 },
      { ...base, id: '3', groupId: 'g-test', points: 9, createdAt: 3 },
    ];
    // Sonstige: (15 + 9) / 2 = 12 → 0,4 × 10 + 0,6 × 12 = 11,2
    expect(getSubjectHalfYearStats(data, 's-deutsch', 'Q1').average).toBeCloseTo(11.2, 5);
  });

  test('Demo-Halbjahresdurchschnitte stimmen', () => {
    const data = createDemoData();
    expect(getHalfYearAverage(data, 'Q3')).toBeCloseTo(11.0, 5);
    expect(getHalfYearAverage(data, 'Q2')).toBeCloseTo(118 / 11, 5);
    expect(getHalfYearAverage(data, 'Q4')).toBeCloseTo(124 / 11, 5);
  });

  test('Kursnote wird auf ganze Punkte gerundet', () => {
    const data = createDemoData();
    const stats = getSubjectHalfYearStats(data, 's-englisch', 'Q3');
    expect(stats.average).toBe(13);
    expect(stats.coursePoint).toBe(13);
    expect(stats.count).toBe(3);
  });
});
