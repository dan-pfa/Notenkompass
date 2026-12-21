import { useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import {
  HALF_YEAR_META,
  HALF_YEARS,
  type AppData,
  type GradeEntry,
  type HalfYear,
} from '../types';
import {
  EXAM_GROUP_ID,
  clampPoints,
  examShareForSubject,
  formatNumber,
  gradeInfo,
  gradeNumberForPoints,
  isSportSubject,
  todayISO,
} from '../lib/grades';
import { Modal, PointPicker } from './ui';

export interface GradeDraft {
  subjectId: string;
  halfYear: HalfYear;
  groupId: string;
  points: number;
  weight: number;
  note: string;
  date: string;
}

function fmtWeight(weight: number): string {
  return Number.isInteger(weight) ? String(weight) : formatNumber(weight, 1);
}

export function GradeEntryModal({
  data,
  entryId,
  initial,
  onClose,
  onSave,
  onDeleteRequest,
}: {
  data: AppData;
  entryId?: string;
  initial?: { subjectId?: string; halfYear?: HalfYear };
  onClose: () => void;
  onSave: (draft: GradeDraft, entryId?: string) => void;
  onDeleteRequest: (entryId: string) => void;
}) {
  const existing: GradeEntry | undefined = entryId
    ? data.grades.find((entry) => entry.id === entryId)
    : undefined;
  const firstSubjectId = data.subjects[0]?.id ?? '';
  const firstGroupId = data.groups[0]?.id ?? '';
  const existingGroupValid = existing && data.groups.some((group) => group.id === existing.groupId);

  const [subjectId, setSubjectId] = useState(existing?.subjectId ?? initial?.subjectId ?? firstSubjectId);
  const [halfYear, setHalfYear] = useState<HalfYear>(
    existing?.halfYear ?? initial?.halfYear ?? data.activeHalfYear,
  );
  const [groupId, setGroupId] = useState(
    existing && existingGroupValid ? existing.groupId : firstGroupId,
  );
  const [points, setPoints] = useState<number | null>(existing?.points ?? null);
  const [weight, setWeight] = useState(existing?.weight ?? 1);
  const [note, setNote] = useState(existing?.note ?? '');
  const [date, setDate] = useState(existing?.date ?? todayISO());

  const group = data.groups.find((item) => item.id === groupId) ?? data.groups[0];
  const info = points !== null ? gradeInfo(points) : null;
  const selectedSubject = data.subjects.find((item) => item.id === subjectId);
  const isExamGroup = groupId === EXAM_GROUP_ID;
  const examSharePercent = Math.round(examShareForSubject(selectedSubject) * 100);
  const otherEffective = weight * (group?.weight ?? 1);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (!subjectId || points === null || !groupId) return;
    onSave(
      {
        subjectId,
        halfYear,
        groupId,
        points: clampPoints(points),
        weight,
        note: note.trim(),
        date,
      },
      existing?.id,
    );
  };

  return (
    <Modal
      title={existing ? 'Note bearbeiten' : 'Note eintragen'}
      eyebrow="15-Punkte-System"
      onClose={onClose}
      width={590}
      footer={
        <>
          {existing && (
            <button
              type="button"
              className="btn btn-danger-ghost modal-delete"
              onClick={() => onDeleteRequest(existing.id)}
            >
              <Trash2 size={16} aria-hidden="true" />
              Löschen
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button
            type="submit"
            form="grade-form"
            className="btn btn-primary"
            disabled={points === null || !subjectId}
          >
            {existing ? 'Änderungen speichern' : 'Note speichern'}
          </button>
        </>
      }
    >
      <form id="grade-form" className="form-stack" onSubmit={handleSubmit}>
        <div className="form-grid two">
          <label className="field">
            <span className="field-label">Fach</span>
            <select value={subjectId} onChange={(event) => setSubjectId(event.target.value)}>
              {data.subjects.map((subject) => (
                <option key={subject.id} value={subject.id}>
                  {subject.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Halbjahr</span>
            <select
              value={halfYear}
              onChange={(event) => setHalfYear(event.target.value as HalfYear)}
            >
              {HALF_YEARS.map((item) => (
                <option key={item} value={item}>
                  {item} · {HALF_YEAR_META[item].sub}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field">
          <span className="field-label">Punkte</span>
          <PointPicker value={points} onChange={setPoints} />
          {points === null && (
            <small className="field-hint">Wähle einen Punktwert von 0 bis 15.</small>
          )}
        </div>

        <div className={`entry-preview tone-${info?.tone ?? 'mid'}`}>
          <span className="entry-preview-points">{points ?? '–'}</span>
          <div className="entry-preview-text">
            {info ? (
              <>
                <strong>
                  {points} Punkte · Note {info.label}
                </strong>
                <span>
                  {info.word} · Notenwert {formatNumber(gradeNumberForPoints(points ?? 0), 1)}
                </span>
              </>
            ) : (
              <>
                <strong>Noch kein Punktwert gewählt</strong>
                <span>0 = ungenügend, 15 = sehr gut</span>
              </>
            )}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Notenart</span>
          <div className="choice-row">
            {data.groups.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`choice-chip ${groupId === item.id ? 'is-active' : ''}`}
                aria-pressed={groupId === item.id}
                onClick={() => setGroupId(item.id)}
              >
                <span>{item.name}</span>
                <small>
                  {item.id === EXAM_GROUP_ID ? `${examSharePercent} %` : `${fmtWeight(item.weight)}×`}
                </small>
              </button>
            ))}
          </div>
        </div>

        <div className="form-grid two">
          <div className="field">
            {isExamGroup ? (
              <>
                <span className="field-label">Gewichtung</span>
                <p className="weight-rule">
                  Klausur zählt {examSharePercent} % der Halbjahresnote
                  {isSportSubject(selectedSubject) ? ' (Sport)' : ''}.
                </p>
                <small className="field-hint">
                  Die übrigen Leistungen zählen die restlichen {100 - examSharePercent} %.
                </small>
              </>
            ) : (
              <>
                <span className="field-label" id="grade-weight-label">
                  Notengewicht
                </span>
                <div className="segmented" role="group" aria-labelledby="grade-weight-label">
                  {[1, 2, 3].map((value) => (
                    <button
                      key={value}
                      type="button"
                      className={weight === value ? 'is-active' : ''}
                      aria-pressed={weight === value}
                      aria-label={`Notengewicht ${value}×`}
                      onClick={() => setWeight(value)}
                    >
                      {value}×
                    </button>
                  ))}
                </div>
                <small className="field-hint">
                  Zählt innerhalb der sonstigen Leistungen {fmtWeight(otherEffective)}× (Gruppe{' '}
                  {fmtWeight(group?.weight ?? 1)}× · Note {fmtWeight(weight)}×).
                </small>
              </>
            )}
          </div>
          <label className="field">
            <span className="field-label">Datum</span>
            <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          </label>
        </div>

        <label className="field">
          <span className="field-label">
            Notiz <small className="optional">optional</small>
          </span>
          <input
            type="text"
            value={note}
            maxLength={160}
            placeholder="z. B. Klausur 2, Referat, mündliche Mitarbeit"
            onChange={(event) => setNote(event.target.value)}
          />
        </label>
      </form>
    </Modal>
  );
}
