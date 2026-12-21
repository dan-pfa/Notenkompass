import { useState, type CSSProperties } from 'react';
import { ChevronRight, Plus, Search } from 'lucide-react';
import {
  HALF_YEAR_META,
  HALF_YEARS,
  SUBJECT_TRACKS,
  SUBJECT_TRACK_META,
  type AppData,
  type HalfYear,
} from '../types';
import {
  formatGrade,
  formatPoints,
  getSubjectSummary,
  gradeInfo,
  gradeNumberForPoints,
  toneForPoints,
} from '../lib/grades';
import { getExamRoleForSubject } from '../lib/abi';
import { SubjectIcon, subjectRoleLabel } from '../components/ui';

type Filter = 'all' | 'LK' | 'GK' | 'WPF' | 'exam';

export function Subjects({
  data,
  onAddSubject,
  onOpenSubject,
  onAddGrade,
}: {
  data: AppData;
  onAddSubject: () => void;
  onOpenSubject: (subjectId: string) => void;
  onAddGrade: (subjectId: string, halfYear: HalfYear) => void;
}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const decimals = data.settings.decimals;
  const active = data.activeHalfYear;

  const rows = data.subjects.map((subject) => ({
    subject,
    summary: getSubjectSummary(data, subject.id),
    role: getExamRoleForSubject(data, subject.id),
  }));
  const examCount = rows.filter((row) => row.role !== null).length;

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = rows.filter((row) => {
    const matchesQuery =
      !normalizedQuery ||
      row.subject.name.toLowerCase().includes(normalizedQuery) ||
      row.subject.short.toLowerCase().includes(normalizedQuery) ||
      row.subject.category.toLowerCase().includes(normalizedQuery) ||
      row.subject.track.toLowerCase().includes(normalizedQuery);
    const matchesFilter =
      filter === 'all' ||
      (filter === 'exam' && row.role !== null) ||
      (SUBJECT_TRACKS as readonly string[]).includes(filter) && row.subject.track === filter;
    return matchesQuery && matchesFilter;
  });

  const filterOptions: Array<{ id: Filter; label: string; count: number; title?: string }> = [
    { id: 'all', label: 'Alle', count: rows.length },
    ...SUBJECT_TRACKS.map((track) => ({
      id: track as Filter,
      label: SUBJECT_TRACK_META[track].short,
      title: SUBJECT_TRACK_META[track].label,
      count: rows.filter((row) => row.subject.track === track).length,
    })),
    { id: 'exam', label: 'Prüfungsfächer', count: examCount },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Fächer</h1>
          <p>Alle Fächer über vier Halbjahre. Öffne ein Fach für Details und einzelne Noten.</p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-primary" onClick={onAddSubject}>
            <Plus size={17} aria-hidden="true" />
            Fach hinzufügen
          </button>
        </div>
      </div>

      {data.subjects.length === 0 ? (
        <div className="card empty-card empty-card-large">
          <span className="empty-card-icon">
            <Plus size={24} aria-hidden="true" />
          </span>
          <h3>Noch keine Fächer</h3>
          <p>
            Lege Fächer an, um Noten im 15-Punkte-System zu erfassen. Vorlagen für Deutsch,
            Mathematik, Englisch und viele weitere Fächer sind vorbereitet.
          </p>
          <button type="button" className="btn btn-primary" onClick={onAddSubject}>
            <Plus size={17} aria-hidden="true" />
            Erstes Fach hinzufügen
          </button>
        </div>
      ) : (
        <>
          <div className="subjects-toolbar">
            <label className="search-field">
              <Search size={17} aria-hidden="true" />
              <input
                type="search"
                value={query}
                placeholder="Fach suchen …"
                aria-label="Fach suchen"
                onChange={(event) => setQuery(event.target.value)}
              />
            </label>
            <div className="filter-chips" role="group" aria-label="Fächer filtern">
              {filterOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`filter-chip ${filter === option.id ? 'is-active' : ''}`}
                  aria-pressed={filter === option.id}
                  title={option.title}
                  onClick={() => setFilter(option.id)}
                >
                  {option.label}
                  <small>{option.count}</small>
                </button>
              ))}
            </div>
          </div>

          <div className="card table-card">
            {filtered.length === 0 ? (
              <div className="table-empty">
                <strong>Keine Fächer gefunden</strong>
                <p>Ändere deine Suche oder wähle einen anderen Filter.</p>
              </div>
            ) : (
              <>
                <div className="table-scroll">
                  <table className="subjects-table">
                    <thead>
                      <tr>
                        <th>Fach</th>
                        {HALF_YEARS.map((halfYear) => (
                          <th
                            key={halfYear}
                            className={halfYear === active ? 'is-active-hy' : ''}
                            title={HALF_YEAR_META[halfYear].long}
                          >
                            <span>{halfYear}</span>
                            <small>{HALF_YEAR_META[halfYear].sub}</small>
                          </th>
                        ))}
                        <th className="align-right">Ø Punkte</th>
                        <th className="align-right">Ø Note</th>
                        <th aria-label="Aktionen" />
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map(({ subject, summary }) => {
                        const avg = summary.averageOfCourses;
                        const grade = avg !== null ? gradeNumberForPoints(avg) : null;
                        const style = { '--subject': subject.color } as CSSProperties;
                        return (
                          <tr
                            key={subject.id}
                            style={style}
                            onClick={() => onOpenSubject(subject.id)}
                          >
                            <td className="cell-subject">
                              <button
                                type="button"
                                className="subject-cell-btn"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onOpenSubject(subject.id);
                                }}
                              >
                                <span className="subject-icon sm">
                                  <SubjectIcon icon={subject.icon} size={18} />
                                </span>
                                <span className="subject-cell-text">
                                  <strong>{subject.name}</strong>
                                  <small>{subjectRoleLabel(data, subject.id)}</small>
                                </span>
                              </button>
                            </td>
                            {HALF_YEARS.map((halfYear) => {
                              const point = summary.perHalfYear[halfYear].coursePoint;
                              return (
                                <td
                                  key={halfYear}
                                  className={`cell-point ${halfYear === active ? 'is-active-hy' : ''}`}
                                >
                                  {point !== null ? (
                                    <span
                                      className={`point-chip tone-${toneForPoints(point)}`}
                                      title={`${point} P · Note ${gradeInfo(point).label} · ${gradeInfo(point).word}`}
                                    >
                                      {point}
                                    </span>
                                  ) : (
                                    <span className="dash">–</span>
                                  )}
                                </td>
                              );
                            })}
                            <td className="align-right cell-score">
                              {avg !== null ? (
                                <>
                                  <strong>{formatPoints(avg, decimals)}</strong>
                                  <small> P</small>
                                </>
                              ) : (
                                <span className="dash">–</span>
                              )}
                            </td>
                            <td className="align-right">
                              {grade !== null && avg !== null ? (
                                <span className={`grade-pill tone-${toneForPoints(avg)}`}>
                                  {formatGrade(grade)}
                                </span>
                              ) : (
                                <span className="dash">–</span>
                              )}
                            </td>
                            <td className="cell-actions">
                              <button
                                type="button"
                                className="icon-btn icon-btn-sm"
                                aria-label={`Note in ${subject.name} für ${active} eintragen`}
                                title={`Note für ${active} eintragen`}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  onAddGrade(subject.id, active);
                                }}
                              >
                                <Plus size={16} />
                              </button>
                              <ChevronRight size={17} className="row-chev" aria-hidden="true" />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="table-footer">
                  <span>
                    {filtered.length} von {data.subjects.length}{' '}
                    {data.subjects.length === 1 ? 'Fach' : 'Fächern'}
                  </span>
                  <span>Halbjahreswerte auf ganze Punkte gerundet · Ø aus den Halbjahren</span>
                </div>
              </>
            )}
          </div>
        </>
      )}
    </div>
  );
}
