import { useState } from 'react';
import { ArrowLeftRight, Plus, X } from 'lucide-react';
import {
  GRADE_INFOS,
  POINT_OPTIONS_DESC,
  formatGrade,
  formatPoints,
  gradeInfo,
  gradeNumberForPoints,
  toneForPoints,
} from '../lib/grades';
import { AnimatedNumber } from '../components/motion';

type ConverterMode = 'points' | 'notes';

interface CalcRow {
  id: number;
  points: number | null;
  weight: number;
}

export function Tools() {
  const [mode, setMode] = useState<ConverterMode>('points');
  const [selectedPoints, setSelectedPoints] = useState(11);
  const [rows, setRows] = useState<CalcRow[]>([
    { id: 1, points: 12, weight: 1 },
    { id: 2, points: 9, weight: 2 },
    { id: 3, points: 10, weight: 1 },
  ]);
  const [nextRowId, setNextRowId] = useState(4);

  const selectedInfo = gradeInfo(selectedPoints);

  const filledRows = rows.filter((row): row is CalcRow & { points: number } => row.points !== null);
  const weightSum = filledRows.reduce((sum, row) => sum + row.weight, 0);
  const weightedSum = filledRows.reduce((sum, row) => sum + row.points * row.weight, 0);
  const calcAverage = weightSum > 0 ? weightedSum / weightSum : null;
  const calcGrade = calcAverage !== null ? gradeNumberForPoints(calcAverage) : null;

  const addRow = () => {
    setRows((current) => [...current, { id: nextRowId, points: null, weight: 1 }]);
    setNextRowId((id) => id + 1);
  };

  const updateRow = (id: number, patch: Partial<CalcRow>) => {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  };

  const removeRow = (id: number) => {
    setRows((current) => current.filter((row) => row.id !== id));
  };

  const tableHalves = [GRADE_INFOS.slice(0, 8), GRADE_INFOS.slice(8)];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Werkzeuge</h1>
          <p>Rechner und Nachschlagewerk für das 15-Punkte-System der gymnasialen Oberstufe.</p>
        </div>
      </div>

      <div className="tools-grid">
        <section className="card tool-card converter-card">
          <div className="tool-head">
            <div>
              <span className="card-kicker">Umrechner</span>
              <h2>Punkte ↔ Note</h2>
            </div>
            <div className="segmented" role="group" aria-label="Umrechnungsrichtung">
              <button
                type="button"
                className={mode === 'points' ? 'is-active' : ''}
                aria-pressed={mode === 'points'}
                onClick={() => setMode('points')}
              >
                Punkte → Note
              </button>
              <button
                type="button"
                className={mode === 'notes' ? 'is-active' : ''}
                aria-pressed={mode === 'notes'}
                onClick={() => setMode('notes')}
              >
                Note → Punkte
              </button>
            </div>
          </div>

          <div className="converter-body">
            <div className="point-grid converter-grid" role="group" aria-label="Wert auswählen">
              {POINT_OPTIONS_DESC.map((points) => {
                const info = gradeInfo(points);
                return (
                  <button
                    key={points}
                    type="button"
                    className={`point-btn tone-${info.tone} ${selectedPoints === points ? 'is-selected' : ''}`}
                    aria-pressed={selectedPoints === points}
                    aria-label={`${points} Punkte, Note ${info.label}`}
                    onClick={() => setSelectedPoints(points)}
                  >
                    <strong>{mode === 'points' ? points : info.label}</strong>
                    <span>{mode === 'points' ? info.label : `${points} P`}</span>
                  </button>
                );
              })}
            </div>

            <div className={`converter-result tone-${selectedInfo.tone}`}>
              <span className="converter-result-label">
                {mode === 'points' ? 'Entspricht Note' : 'Entspricht Punkten'}
              </span>
              <div key={`${mode}-${selectedPoints}`} className="converter-big">
                {mode === 'points' ? selectedInfo.label : `${selectedPoints} P`}
              </div>
              <p>
                {selectedPoints} Punkte · Note {selectedInfo.label} · Notenwert{' '}
                {formatGrade(selectedInfo.value)}
              </p>
              <span className="converter-word">{selectedInfo.word}</span>
            </div>
          </div>
          <p className="tool-note">
            <ArrowLeftRight size={14} aria-hidden="true" />
            15 Punkte = 1+ (sehr gut) · 11 Punkte = 2 (gut) · 5 Punkte = 4 (ausreichend) · 0 Punkte
            = 6 (ungenügend)
          </p>
        </section>

        <section className="card tool-card calc-card">
          <div className="tool-head">
            <div>
              <span className="card-kicker">Schnellrechner</span>
              <h2>Durchschnitt berechnen</h2>
            </div>
          </div>

          <div className="calc-rows">
            {rows.map((row, index) => (
              <div className="calc-row" key={row.id}>
                <span className="calc-index">{index + 1}</span>
                <select
                  aria-label={`Note ${index + 1}`}
                  value={row.points ?? ''}
                  onChange={(event) =>
                    updateRow(row.id, {
                      points: event.target.value === '' ? null : Number(event.target.value),
                    })
                  }
                >
                  <option value="">Note wählen</option>
                  {POINT_OPTIONS_DESC.map((points) => (
                    <option key={points} value={points}>
                      {points} P · {gradeInfo(points).label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label={`Gewichtung Note ${index + 1}`}
                  className="calc-weight"
                  value={row.weight}
                  onChange={(event) => updateRow(row.id, { weight: Number(event.target.value) })}
                >
                  {[1, 2, 3].map((weight) => (
                    <option key={weight} value={weight}>
                      {weight}×
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  className="icon-btn icon-btn-sm"
                  aria-label={`Zeile ${index + 1} entfernen`}
                  onClick={() => removeRow(row.id)}
                >
                  <X size={16} />
                </button>
              </div>
            ))}
          </div>

          <button type="button" className="btn btn-soft btn-sm" onClick={addRow}>
            <Plus size={16} aria-hidden="true" />
            Note hinzufügen
          </button>

          <div className="calc-result">
            <div>
              <span className="card-kicker">Ergebnis</span>
              <div className="calc-result-num">
                {calcAverage !== null ? (
                  <AnimatedNumber value={calcAverage} format={(v) => formatPoints(v, 2)} duration={560} />
                ) : (
                  '–'
                )}
                <small> P</small>
              </div>
              <p>
                {calcAverage !== null && calcGrade !== null
                  ? `${filledRows.length} ${filledRows.length === 1 ? 'Note' : 'Noten'} · gewichtet mit ${weightSum}×`
                  : 'Wähle mindestens eine Note.'}
              </p>
            </div>
            <div className={`calc-grade tone-${calcAverage !== null ? toneForPoints(calcAverage) : 'mid'}`}>
              {calcGrade !== null ? (
                <AnimatedNumber value={calcGrade} format={formatGrade} duration={560} from={6} />
              ) : (
                '–'
              )}
            </div>
          </div>
        </section>

        <section className="card tool-card grade-table-card">
          <div className="tool-head">
            <div>
              <span className="card-kicker">Nachschlagen</span>
              <h2>Die 16 Notenstufen</h2>
            </div>
            <span className="soft-badge">Sachsen-Anhalt · Oberstufe</span>
          </div>
          <div className="grade-tables">
            {tableHalves.map((half, tableIndex) => (
              <div className="table-scroll" key={tableIndex}>
                <table className="grade-table">
                  <thead>
                    <tr>
                      <th>Punkte</th>
                      <th>Note</th>
                      <th>Notenwert</th>
                      <th>Bezeichnung</th>
                    </tr>
                  </thead>
                  <tbody>
                    {half.map((info) => (
                      <tr
                        key={info.points}
                        className={selectedPoints === info.points ? 'is-current' : ''}
                      >
                        <td>
                          <span className={`point-chip tone-${info.tone}`}>{info.points}</span>
                        </td>
                        <td>
                          <strong>{info.label}</strong>
                        </td>
                        <td>{formatGrade(info.value)}</td>
                        <td>{info.word}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
          <p className="tool-note">
            Die Tabelle gilt für die Qualifikationsphase der gymnasialen Oberstufe. In der
            Einführungsphase werden klassische Noten von 1 bis 6 vergeben.
          </p>
        </section>
      </div>
    </div>
  );
}
