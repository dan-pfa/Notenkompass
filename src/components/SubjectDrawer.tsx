import { ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react';
import {
  HALF_YEAR_META,
  HALF_YEARS,
  type AppData,
  type HalfYear,
} from '../types';
import {
  EXAM_GROUP_ID,
  examShareForSubject,
  formatDateDE,
  formatGrade,
  formatNumber,
  formatPoints,
  getGroupMap,
  gradeInfo,
  getSubjectSummary,
  gradeNumberForPoints,
  toneForPoints,
} from '../lib/grades';
import { Sparkline } from './Charts';
import { AnimatedNumber } from './motion';
import { SubjectIcon, subjectRoleLabel, useOverlay } from './ui';

export function SubjectDrawer({
  data,
  subjectId,
  onClose,
  onHalfYearChange,
  onAddGrade,
  onEditEntry,
  onEditSubject,
  onDeleteSubject,
}: {
  data: AppData;
  subjectId: string;
  onClose: () => void;
  onHalfYearChange: (halfYear: HalfYear) => void;
  onAddGrade: (subjectId: string, halfYear: HalfYear) => void;
  onEditEntry: (entryId: string) => void;
  onEditSubject: (subjectId: string) => void;
  onDeleteSubject: (subjectId: string) => void;
}) {
  useOverlay(onClose);
  const subject = data.subjects.find((item) => item.id === subjectId);
  if (!subject) return null;

  const summary = getSubjectSummary(data, subject.id);
  const active = data.activeHalfYear;
  const stats = summary.perHalfYear[active];
  const decimals = data.settings.decimals;
  const groupMap = getGroupMap(data.groups);
  const entries = [...stats.entries].sort((a, b) => {
    if (a.date !== b.date) return b.date.localeCompare(a.date);
    return b.createdAt - a.createdAt;
  });
  const sparkValues = HALF_YEARS.map((halfYear) => summary.perHalfYear[halfYear].average);
  const examSharePercent = Math.round(examShareForSubject(subject) * 100);

  return (
    <div className="drawer-layer">
      <div
        className="drawer-backdrop"
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      />
      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="subject-drawer-title"
        style={{ '--subject': subject.color } as React.CSSProperties}
      >
        <header className="drawer-head">
          <div className="subject-identity">
            <span className="subject-icon lg">
              <SubjectIcon icon={subject.icon} size={23} />
            </span>
            <div>
              <span className="eyebrow">{subjectRoleLabel(data, subject.id)}</span>
              <h2 id="subject-drawer-title">{subject.name}</h2>
            </div>
          </div>
          <div className="drawer-head-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label="Fach bearbeiten"
              title="Fach bearbeiten"
              onClick={() => onEditSubject(subject.id)}
            >
              <Pencil size={17} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Fachdetails schließen"
              onClick={onClose}
            >
              <X size={19} />
            </button>
          </div>
        </header>

        <div className="drawer-body">
          <div className="drawer-summary">
            <div className="drawer-summary-main">
              <span>Schnitt {active}</span>
              <strong>
                {stats.average !== null ? (
                  <AnimatedNumber
                    value={stats.average}
                    format={(v) => formatPoints(v, decimals)}
                    duration={700}
                  />
                ) : (
                  '–'
                )}
                <small> P</small>
              </strong>
            </div>
            <div className="drawer-summary-side">
              <div>
                <span>Note</span>
                <strong>
                  {stats.average !== null ? (
                    <AnimatedNumber
                      value={stats.average}
                      format={(v) => formatGrade(gradeNumberForPoints(v))}
                      duration={700}
                      from={6}
                    />
                  ) : (
                    '–'
                  )}
                </strong>
              </div>
              <div>
                <span>Kursnote</span>
                <strong>
                  {stats.coursePoint !== null ? (
                    <>
                      <AnimatedNumber
                        value={stats.coursePoint}
                        format={(v) => String(Math.round(v))}
                        duration={700}
                      />{' '}
                      P
                    </>
                  ) : (
                    '–'
                  )}
                </strong>
              </div>
            </div>
            <Sparkline values={sparkValues} stroke={subject.color} />
          </div>

          <div className="hy-tabs" role="tablist" aria-label="Halbjahr wählen">
            {HALF_YEARS.map((halfYear) => {
              const point = summary.perHalfYear[halfYear].coursePoint;
              return (
                <button
                  key={halfYear}
                  type="button"
                  role="tab"
                  aria-selected={active === halfYear}
                  className={active === halfYear ? 'is-active' : ''}
                  onClick={() => onHalfYearChange(halfYear)}
                >
                  <span>{halfYear}</span>
                  <small>{HALF_YEAR_META[halfYear].sub}</small>
                  <strong>{point !== null ? `${point} P` : '–'}</strong>
                </button>
              );
            })}
          </div>

          <div className="drawer-section-head">
            <div>
              <h3>Noten in {active}</h3>
              <p>
                {stats.count === 0
                  ? 'Noch keine Einträge'
                  : `${stats.count} ${stats.count === 1 ? 'Eintrag' : 'Einträge'} · gewichtet`}
              </p>
            </div>
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => onAddGrade(subject.id, active)}
            >
              <Plus size={16} aria-hidden="true" />
              Note hinzufügen
            </button>
          </div>

          {entries.length === 0 ? (
            <div className="empty-inline">
              <span className="empty-inline-icon">
                <SubjectIcon icon={subject.icon} size={22} />
              </span>
              <strong>Noch keine Noten in {active}</strong>
              <p>Trage deine erste Leistung ein. Der Schnitt wird sofort berechnet.</p>
              <button
                type="button"
                className="btn btn-soft btn-sm"
                onClick={() => onAddGrade(subject.id, active)}
              >
                <Plus size={15} aria-hidden="true" />
                Erste Note eintragen
              </button>
            </div>
          ) : (
            <div className="entry-list">
              {entries.map((entry) => {
                const group = groupMap.get(entry.groupId);
                const isExam = entry.groupId === EXAM_GROUP_ID;
                const effective = entry.weight * (group?.weight ?? 1);
                const info = gradeInfo(entry.points);
                const metaParts = [
                  entry.date ? formatDateDE(entry.date) : '',
                  isExam
                    ? `Klausur · ${examSharePercent} % der Halbjahresnote`
                    : effective !== 1
                      ? `${formatNumber(effective, Number.isInteger(effective) ? 0 : 1)}× gewichtet`
                      : '',
                ].filter(Boolean);
                return (
                  <button
                    key={entry.id}
                    type="button"
                    className="entry-row"
                    onClick={() => onEditEntry(entry.id)}
                    aria-label={`${group?.name ?? 'Note'} mit ${entry.points} Punkten bearbeiten`}
                  >
                    <span className={`entry-points tone-${toneForPoints(entry.points)}`}>
                      {entry.points}
                    </span>
                    <span className="entry-main">
                      <strong>{group?.name ?? 'Notenart'}</strong>
                      <span>
                        {entry.note || `Note ${info.label} · ${info.word}`}
                        {metaParts.length > 0 ? ` · ${metaParts.join(' · ')}` : ''}
                      </span>
                    </span>
                    <span className="entry-note-label">{info.label}</span>
                    <ChevronRight size={17} className="entry-chevron" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          )}

          <p className="drawer-note">
            Die Kursnote gewichtet Klausuren mit {examSharePercent} % und die übrigen Leistungen mit{' '}
            {100 - examSharePercent} % und rundet auf ganze Punkte (ab ,5 auf). Sie zählt im
            Abiturplaner für Block I.
          </p>
        </div>

        <footer className="drawer-foot">
          <button
            type="button"
            className="btn btn-danger-ghost"
            onClick={() => onDeleteSubject(subject.id)}
          >
            <Trash2 size={16} aria-hidden="true" />
            Fach löschen
          </button>
          <button
            type="button"
            className="btn btn-soft"
            onClick={() => onEditSubject(subject.id)}
          >
            <Pencil size={16} aria-hidden="true" />
            Fach bearbeiten
          </button>
        </footer>
      </aside>
    </div>
  );
}
