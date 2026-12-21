import type { CSSProperties } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Lock,
  Plus,
  RotateCcw,
  Target,
  XCircle,
} from 'lucide-react';
import {
  EXAM_META,
  EXAM_ROLES,
  HALF_YEARS,
  type AppData,
  type ExamRole,
  type WeightMode,
} from '../types';
import {
  courseKey,
  getExamRoleForSubject,
  isKeyLocked,
  type AbiCheck,
  type AbiIssue,
  type AbiPlan,
  type ForecastResult,
} from '../lib/abi';
import {
  POINT_OPTIONS_DESC,
  formatGrade,
  formatPoints,
  gradeInfo,
  toneForPoints,
} from '../lib/grades';
import { SubjectIcon } from '../components/ui';
import { AnimatedNumber } from '../components/motion';

const GOAL_OPTIONS = Array.from({ length: 31 }, (_, i) => Math.round((1 + i * 0.1) * 10) / 10);
const WEIGHT_MODES: Array<{ id: WeightMode; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'double', label: 'Doppelt' },
  { id: 'single', label: 'Einfach' },
];

function StatusIcon({ status }: { status: AbiCheck['status'] }) {
  if (status === 'ok') return <CheckCircle2 size={18} aria-hidden="true" />;
  if (status === 'fail') return <XCircle size={18} aria-hidden="true" />;
  return <Clock size={18} aria-hidden="true" />;
}

function Issues({ issues }: { issues: AbiIssue[] }) {
  if (issues.length === 0) return null;
  return (
    <ul className="issue-list">
      {issues.map((issue, index) => (
        <li key={`${issue.text}-${index}`} className={`issue-row is-${issue.level}`}>
          {issue.level === 'fail' ? <XCircle size={16} /> : <Clock size={16} />}
          <span>{issue.text}</span>
        </li>
      ))}
    </ul>
  );
}

export function Abi({
  data,
  plan,
  forecast,
  onExamSubjectChange,
  onExamPointsChange,
  onWeightModeChange,
  onToggleCourse,
  onAutoSelection,
  onGoalGradeChange,
  onAddSubject,
}: {
  data: AppData;
  plan: AbiPlan;
  forecast: ForecastResult | null;
  onExamSubjectChange: (role: ExamRole, subjectId: string | null) => void;
  onExamPointsChange: (role: ExamRole, points: number | null) => void;
  onWeightModeChange: (mode: WeightMode) => void;
  onToggleCourse: (key: string) => void;
  onAutoSelection: () => void;
  onGoalGradeChange: (grade: number) => void;
  onAddSubject: () => void;
}) {
  const allOk = plan.complete && plan.checks.every((check) => check.status === 'ok');
  const statusTone: AbiCheck['status'] = plan.complete
    ? plan.passed
      ? 'ok'
      : 'fail'
    : 'warn';
  const statusText = plan.complete
    ? plan.passed
      ? 'Bestanden'
      : 'Nicht bestanden'
    : 'Noch nicht vollständig';
  const heroEyebrow = plan.complete ? 'Abiturnote' : 'Aktueller Stand';
  const blockIKnown = plan.blockI.points !== null;
  const blockIPointsShown = plan.currentBlockIPoints;
  const heroShowsPoints = plan.grade === null && plan.hasAnyResults;
  const blockIMissingOutside =
    !blockIKnown && plan.blockI.simpleCount >= 36 && plan.blockI.excludedCount < 2;
  const enteredExams = EXAM_ROLES.length - plan.blockII.missing;
  const totalLabel = plan.complete ? 'Gesamtpunktzahl' : 'Bisher gesammelt';
  const hasMusicArtRequirement = data.subjects.some(
    (subject) =>
      subject.requirementGroup === 'musik-kunst' &&
      HALF_YEARS.filter((halfYear) => plan.includedKeys.has(courseKey(subject.id, halfYear)))
        .length >= 2,
  );

  const forecastTone: AbiCheck['status'] = !forecast
    ? 'warn'
    : forecast.passed === null
      ? 'warn'
      : forecast.passed
        ? 'ok'
        : 'fail';
  const forecastText = !forecast
    ? ''
    : forecast.passed === null
      ? 'Prognose nicht möglich'
      : forecast.passed
        ? 'Prognose: bestanden'
        : 'Prognose: nicht bestanden';
  const forecastIssues = forecast
    ? [...forecast.blockI.issues, ...forecast.blockII.issues]
    : [];
  const trendText =
    forecast && Math.abs(forecast.trendPerHalfYear) >= 0.05
      ? `Entwicklung ${forecast.trendPerHalfYear > 0 ? '+' : '−'}${formatPoints(
          Math.abs(forecast.trendPerHalfYear),
          1,
        )} P je Halbjahr`
      : 'Entwicklung gleichbleibend';
  const projectedParts: string[] = [];
  if (forecast) {
    if (forecast.projectedCount > 0) {
      projectedParts.push(
        `${forecast.projectedCount} fehlende ${
          forecast.projectedCount === 1 ? 'Halbjahresergebnis' : 'Halbjahresergebnisse'
        }`,
      );
    }
    if (forecast.blockII.projectedExams > 0) {
      projectedParts.push(
        `${forecast.blockII.projectedExams} ${
          forecast.blockII.projectedExams === 1 ? 'Prüfung' : 'Prüfungen'
        }`,
      );
    }
  }
  const projectionNote =
    projectedParts.length > 0
      ? `${projectedParts.join(' und ')} mit deinem Schnitt und Entwicklungsweg hochgerechnet.`
      : 'Alle Ergebnisse sind eingetragen.';
  const targetNote = plan.targetReached
    ? `${plan.target.requiredTotal} P nötig`
    : plan.target.achieved
      ? plan.complete
        ? 'Bestehensregeln nicht erfüllt'
        : 'Abschluss noch offen'
      : `${plan.target.requiredTotal} P nötig${plan.target.blockIReady ? '' : ' · Block I offen'}`;

  return (
    <div className="page abi-page">
      <div className="page-header">
        <div>
          <h1>Abiturplaner</h1>
          <p>Block I und Block II nach der Oberstufenverordnung Sachsen-Anhalt – im 15-Punkte-System.</p>
        </div>
        <span className="soft-badge">OberStV §§ 38, 39 · Stand 2023</span>
      </div>

      <section className="abi-summary-grid">
        <div className="abi-hero-card">
          <div className="hero-glow" aria-hidden="true" />
          <div className="abi-hero-top">
            <div className="abi-hero-heading">
              <span className="hero-eyebrow">
                <span className="hero-dot" />
                {heroEyebrow}
              </span>
              <span className="abi-hero-caption">
                {plan.complete
                  ? 'Alle Ergebnisse sind eingetragen'
                  : heroShowsPoints
                    ? 'So viele Punkte wären mit deinen aktuellen Noten eingebracht'
                    : 'Noch keine Noten erfasst'}
              </span>
            </div>
            <span className="abi-hero-tag">Sachsen-Anhalt</span>
          </div>
          <div className="abi-hero-main">
            <div className="abi-grade-block">
              <div className="abi-grade-value-row">
                <span className="abi-grade-big">
                  {plan.grade !== null ? (
                    <AnimatedNumber value={plan.grade} format={formatGrade} duration={1150} from={6} />
                  ) : heroShowsPoints ? (
                    <AnimatedNumber value={plan.total} format={(v) => String(Math.round(v))} duration={1150} />
                  ) : (
                    '–'
                  )}
                </span>
                {heroShowsPoints && <span className="abi-grade-unit">/ 900 P</span>}
              </div>
              <span className={`status-pill is-${statusTone}`}>
                <StatusIcon status={statusTone} />
                {statusText}
              </span>
            </div>
            <div className="abi-hero-stats">
              <div className="abi-stat">
                <span>Block I</span>
                <strong>
                  {blockIPointsShown !== null ? (
                    <AnimatedNumber value={blockIPointsShown} format={(v) => String(Math.round(v))} duration={950} />
                  ) : (
                    '–'
                  )}
                  <small> / 600 P</small>
                </strong>
                <em>
                  {blockIKnown
                    ? `${plan.blockI.simpleCount} Ergebnisse`
                    : blockIMissingOutside
                      ? `${plan.blockI.excludedCount} von 2 Kursen außerhalb`
                      : `${plan.blockI.simpleCount} von 36 Ergebnissen`}
                </em>
              </div>
              <div className="abi-stat">
                <span>Block II</span>
                <strong>
                  <AnimatedNumber value={plan.blockII.total} format={(v) => String(Math.round(v))} duration={950} />
                  <small> / 300 P</small>
                </strong>
                <em>
                  {plan.blockII.complete
                    ? '5 Prüfungen × 4'
                    : `${enteredExams} von 5 Prüfungen`}
                </em>
              </div>
              <div className="abi-stat">
                <span>Ziel {formatGrade(plan.target.grade)}</span>
                <strong>
                  <AnimatedNumber
                    value={plan.target.achieved ? plan.target.buffer : plan.target.missing}
                    format={(v) => String(Math.round(v))}
                    duration={950}
                  />
                  <small> P {plan.target.achieved ? 'Puffer' : 'fehlen'}</small>
                </strong>
                <em>{targetNote}</em>
              </div>
            </div>
          </div>
          <div className="abi-total">
            <div className="row-between">
              <span>{totalLabel}</span>
              <strong>
                <AnimatedNumber value={plan.total} format={(v) => String(Math.round(v))} duration={950} /> von
                900 Punkten
              </strong>
            </div>
            <div className="progress progress-dark">
              <span style={{ width: `${Math.min(100, (plan.total / 900) * 100)}%` }} />
            </div>
          </div>
          {!plan.complete && (
            <div className={`abi-forecast ${forecast ? '' : 'is-empty'}`}>
              <div className="abi-forecast-head">
                <div className="abi-forecast-title">
                  <span className="abi-forecast-kicker">Prognose</span>
                  <span className="abi-forecast-sub">
                    Hochrechnung deiner Noten mit dem Entwicklungstrend
                  </span>
                </div>
                {forecast ? (
                  <span className={`abi-forecast-badge is-${forecastTone}`}>
                    {forecast.passed === null
                      ? 'Nicht berechenbar'
                      : forecast.grade !== null
                        ? `Note ${formatGrade(forecast.grade)}`
                        : 'Nicht bestanden'}
                  </span>
                ) : (
                  <span className="abi-forecast-badge">Keine Prognose</span>
                )}
              </div>
              {forecast ? (
                <>
                  <div className="abi-forecast-grid">
                    <div>
                      <span>Note</span>
                      <strong>{forecast.grade !== null ? formatGrade(forecast.grade) : '–'}</strong>
                    </div>
                    <div>
                      <span>Block I</span>
                      <strong>
                        {forecast.blockI.points !== null ? forecast.blockI.points : '–'}
                        <small> / 600 P</small>
                      </strong>
                    </div>
                    <div>
                      <span>Block II</span>
                      <strong>
                        {forecast.blockII.total}
                        <small> / 300 P</small>
                      </strong>
                    </div>
                    <div>
                      <span>Gesamt</span>
                      <strong>
                        {forecast.blockI.points !== null ? forecast.total : '–'}
                        <small> / 900 P</small>
                      </strong>
                    </div>
                  </div>
                  <p className="abi-forecast-note">
                    {forecastText} · Berechnet aus deinen eingetragenen Noten: Schnitt Ø{' '}
                    <strong>{formatPoints(forecast.currentAverage, 1)} P</strong> · {trendText} ·{' '}
                    {projectionNote}
                  </p>
                  {forecastIssues.length > 0 && (
                    <div className="abi-forecast-issues">
                      <Issues issues={forecastIssues} />
                    </div>
                  )}
                </>
              ) : (
                <p className="abi-forecast-note">
                  Noch keine Prognose: Trage zuerst Noten ein. Die Prognose beruht allein auf deinen
                  eingetragenen Noten und ihrem Entwicklungstrend.
                </p>
              )}
            </div>
          )}
        </div>

        <section className="card abi-checks-card">
          <div className="rail-head">
            <div>
              <span className="card-kicker">Checkliste</span>
              <h2>Bestehensregeln</h2>
            </div>
            <span className={`soft-badge is-${statusTone}`}>{allOk ? 'Alle erfüllt' : 'Prüfen'}</span>
          </div>
          <ul className="check-list">
            {plan.checks.map((check) => (
              <li key={check.id} className={`check-row is-${check.status}`}>
                <span className="check-icon">
                  <StatusIcon status={check.status} />
                </span>
                <span className="check-text">
                  <strong>{check.label}</strong>
                  <small>{check.detail}</small>
                </span>
              </li>
            ))}
          </ul>
          {!allOk && (
            <p className="checks-note">
              Die Checkliste prüft deinen aktuellen Stand – also die tatsächlich eingetragenen
              Ergebnisse. Die Prognose ist eine Hochrechnung mit deinem Entwicklungstrend.
            </p>
          )}
        </section>
      </section>

      <div className="abi-layout">
        <div className="abi-main">
          <section className="card abi-card">
            <div className="abi-card-head">
              <div>
                <span className="card-kicker">Block II</span>
                <h2>Prüfungsfächer</h2>
              </div>
              <span className="soft-badge">{plan.blockII.total} / 300 P</span>
            </div>
            <p className="abi-card-desc">
              Fünf Prüfungselemente zählen je vierfach. P1 und P2 werden schriftlich auf erhöhtem Niveau
              geprüft, P3 und P4 schriftlich auf grundlegendem Niveau, P5 mündlich. Wähle das Fach und
              trage die Punkte ein – gezählt werden nur eingetragene Prüfungsergebnisse.
            </p>

            {data.subjects.length === 0 ? (
              <div className="empty-inline">
                <span className="empty-inline-icon">
                  <Plus size={22} />
                </span>
                <strong>Lege zuerst deine Fächer an</strong>
                <p>Danach kannst du hier deine fünf Prüfungsfächer auswählen.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={onAddSubject}>
                  <Plus size={15} /> Fach hinzufügen
                </button>
              </div>
            ) : (
              <div className="exam-list">
                {EXAM_ROLES.map((role) => {
                  const meta = EXAM_META[role];
                  const assignment = data.exams[role];
                  const open = assignment.subjectId === null || assignment.points === null;
                  const entered = !open;
                  const contribution = entered
                    ? `${(assignment.points as number) * 4} P`
                    : '–';
                  return (
                    <div key={role} className={`exam-row ${meta.eA ? 'is-ea' : ''} ${open ? 'is-open' : ''}`}>
                      <span className={`exam-role ${meta.eA ? 'is-ea' : ''}`}>{meta.short}</span>
                      <div className="exam-info">
                        <strong>{meta.title}</strong>
                        <small>{meta.kind}</small>
                      </div>
                      <label className="exam-field exam-subject">
                        <span className="exam-field-label">Fach</span>
                        <select
                          aria-label={`Fach für ${meta.title}`}
                          value={assignment.subjectId ?? ''}
                          onChange={(event) => onExamSubjectChange(role, event.target.value || null)}
                        >
                          <option value="">Fach wählen</option>
                          {data.subjects.map((subject) => {
                            const taken = EXAM_ROLES.some(
                              (other) => other !== role && data.exams[other].subjectId === subject.id,
                            );
                            return (
                              <option
                                key={subject.id}
                                value={subject.id}
                                disabled={taken && subject.id !== assignment.subjectId}
                              >
                                {subject.name} ({subject.track})
                              </option>
                            );
                          })}
                        </select>
                      </label>
                      <label className="exam-field exam-points">
                        <span className="exam-field-label">Punkte</span>
                        <select
                          aria-label={`Punkte für ${meta.title}`}
                          value={assignment.points === null ? '' : String(assignment.points)}
                          disabled={assignment.subjectId === null}
                          title={
                            assignment.subjectId === null
                              ? 'Wähle zuerst ein Prüfungsfach'
                              : 'Prüfungspunktzahl wählen'
                          }
                          onChange={(event) =>
                            onExamPointsChange(
                              role,
                              event.target.value === '' ? null : Number(event.target.value),
                            )
                          }
                        >
                          <option value="">–</option>
                          {POINT_OPTIONS_DESC.map((points) => (
                            <option key={points} value={points}>
                              {points} P · {gradeInfo(points).label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <span
                        className="exam-contribution"
                        title={entered ? 'Vierfach gewichtet' : 'Noch kein vollständiges Ergebnis'}
                      >
                        {contribution}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <Issues issues={plan.blockII.issues} />
          </section>

          <section className="card abi-card">
            <div className="abi-card-head">
              <div>
                <span className="card-kicker">Block I</span>
                <h2>Qualifikationsphase</h2>
              </div>
              <span className="soft-badge">
                {plan.blockI.simpleCount} Ergebnisse ·{' '}
                {blockIPointsShown !== null ? `${blockIPointsShown} P` : '– P'}
              </span>
            </div>
            <p className="abi-card-desc">
              Wähle 36 bis 40 Kurshalbjahre. Pflicht- und Prüfungsfächer sind automatisch enthalten;
              optionale Ergebnisse kannst du anklicken. Fehlende Ergebnisse bleiben leer.
            </p>

            {data.subjects.length === 0 ? (
              <div className="empty-inline">
                <span className="empty-inline-icon">
                  <Plus size={22} />
                </span>
                <strong>Noch keine Fächer vorhanden</strong>
                <p>Sobald Fächer und Noten erfasst sind, erscheint hier die Block-I-Auswahl.</p>
                <button type="button" className="btn btn-soft btn-sm" onClick={onAddSubject}>
                  <Plus size={15} /> Fach hinzufügen
                </button>
              </div>
            ) : (
              <>
                <div className="abi-controls">
                  <div className="abi-control">
                    <span className="field-label">Doppelgewichtung der eA-Fächer</span>
                    <div className="segmented" role="group" aria-label="eA-Fächer gewichten">
                      {WEIGHT_MODES.map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          className={data.weightMode === mode.id ? 'is-active' : ''}
                          aria-pressed={data.weightMode === mode.id}
                          onClick={() => onWeightModeChange(mode.id)}
                        >
                          {mode.label}
                        </button>
                      ))}
                    </div>
                    <small className="field-hint">
                      {data.weightMode === 'auto' ? 'Automatisch: beste gültige Variante. ' : ''}
                      {plan.weightUsed === 'double'
                        ? `P1 und P2 zählen doppelt (${plan.blockI.weightedCount} Wertungen).`
                        : `Einfache Wertung (${plan.blockI.weightedCount} Wertungen).`}
                    </small>
                  </div>
                  <div className="abi-control abi-control-end">
                    <span className={`select-mode ${plan.isManual ? 'is-manual' : ''}`}>
                      {plan.isManual ? 'Manuelle Auswahl' : 'Automatische Auswahl'}
                    </span>
                    {plan.isManual && (
                      <button type="button" className="btn btn-soft btn-sm" onClick={onAutoSelection}>
                        <RotateCcw size={15} /> Automatisch zurücksetzen
                      </button>
                    )}
                  </div>
                </div>

                <div className="block-stats">
                  <div>
                    <span>Ergebnisse</span>
                    <strong>
                      {plan.blockI.simpleCount}
                      <small> / 36–40</small>
                    </strong>
                  </div>
                  <div>
                    <span>Nicht eingebracht</span>
                    <strong>
                      {plan.blockI.excludedCount}
                      <small> {plan.blockI.excludedCount === 1 ? 'Kurs' : 'Kurse'}</small>
                    </strong>
                  </div>
                  <div>
                    <span>Unterkurse</span>
                    <strong>
                      {plan.blockI.underCount}
                      <small> / {plan.blockI.underLimit} erlaubt</small>
                    </strong>
                  </div>
                  <div>
                    <span>Punkte Block I</span>
                    <strong>
                      {blockIPointsShown ?? '–'}
                      <small> / 600 P</small>
                    </strong>
                  </div>
                </div>

                <div className="course-list">
                  {data.subjects.map((subject) => {
                    const role = getExamRoleForSubject(data, subject.id);
                    const locked = isKeyLocked(data, subject.id);
                    const selectedForSubject = HALF_YEARS.reduce(
                      (count, halfYear) =>
                        count + (plan.includedKeys.has(courseKey(subject.id, halfYear)) ? 1 : 0),
                      0,
                    );
                    const badge =
                      role !== null
                        ? `${role} · Prüfung`
                        : subject.requiredCount === 4
                          ? 'Pflichtfach'
                          : subject.requirementGroup === 'musik-kunst'
                            ? 'Musik/Kunst · 2 HJ'
                            : subject.requirementGroup === 'naturwissenschaft'
                              ? 'Naturwissenschaft · 4 HJ'
                              : subject.requiredCount === 2
                                ? 'Pflicht: 2 HJ'
                                : 'Wahl';
                    const badgeClass =
                      role !== null
                        ? 'is-exam'
                        : subject.requirementGroup !== null || subject.requiredCount > 0
                          ? 'is-required'
                          : 'is-elective';
                    return (
                      <div
                        className="course-row"
                        key={subject.id}
                        style={{ '--subject': subject.color } as CSSProperties}
                      >
                        <div className="course-subject">
                          <span className="subject-chip">
                            <SubjectIcon icon={subject.icon} size={17} />
                          </span>
                          <div className="course-subject-text">
                            <strong>{subject.name}</strong>
                            <small>
                              {subject.track} · {subject.category}
                            </small>
                          </div>
                          <span className={`req-badge ${badgeClass}`}>{badge}</span>
                        </div>
                        <div className="course-chips">
                          {HALF_YEARS.map((halfYear) => {
                            const key = courseKey(subject.id, halfYear);
                            const result = plan.available.get(key);
                            if (!result) {
                              return (
                                <span
                                  key={halfYear}
                                  className="course-chip is-missing"
                                  title="Kein Ergebnis erfasst"
                                >
                                  <span>{halfYear}</span>
                                  <strong>–</strong>
                                </span>
                              );
                            }
                            const included = plan.includedKeys.has(key);
                            const atMusicArtMinimum =
                              role === null &&
                              subject.requirementGroup === 'musik-kunst' &&
                              included &&
                              hasMusicArtRequirement &&
                              selectedForSubject <= 2;
                            const atScienceRequirement =
                              role === null &&
                              subject.requirementGroup === 'naturwissenschaft' &&
                              subject.requiredCount !== 4 &&
                              included &&
                              selectedForSubject === 4;
                            const atMinimum =
                              role === null &&
                              ((subject.requiredCount === 2 &&
                                subject.requirementGroup === null &&
                                included &&
                                selectedForSubject <= 2) ||
                                atMusicArtMinimum ||
                                atScienceRequirement);
                            return (
                              <button
                                key={halfYear}
                                type="button"
                                className={`course-chip tone-${toneForPoints(result.points)} ${
                                  included ? 'is-included' : ''
                                } ${locked ? 'is-locked' : ''}`}
                                aria-pressed={included}
                                aria-label={`${subject.name} ${halfYear}: ${result.points} Punkte, ${
                                  included ? 'eingebracht' : 'nicht eingebracht'
                                }`}
                                title={
                                  locked
                                    ? 'Pflicht: wird immer eingebracht'
                                    : atMusicArtMinimum
                                      ? 'Mindestens zwei Halbjahre aus Musik oder Kunst bleiben eingebracht'
                                      : atScienceRequirement
                                        ? 'Eine Naturwissenschaft muss mit allen vier Halbjahren eingebracht werden'
                                        : atMinimum
                                          ? 'Mindestens zwei Halbjahre bleiben eingebracht'
                                          : included
                                            ? 'Klicken, um das Ergebnis nicht einzubringen'
                                            : 'Klicken, um das Ergebnis einzubringen'
                                }
                                onClick={() => onToggleCourse(key)}
                              >
                                <span>{halfYear}</span>
                                <strong>{result.points}</strong>
                                {included && (locked ? <Lock size={11} /> : <Check size={12} />)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
            <Issues issues={plan.blockI.issues} />
            <p className="abi-note">
              Halbjahresergebnisse werden aus deinen Noten berechnet (Klausur 40 %, Sport 20 %) und
              kaufmännisch auf ganze Punkte gerundet. Rechtsgrundlage: §§ 38 und 39
              Oberstufenverordnung Sachsen-Anhalt sowie RdErl. Leistungsbewertung Nr. 4.1.10. Im
              Einzelfall entscheidet deine Schule.
            </p>
          </section>
        </div>

        <aside className="abi-rail">
          <section className="card rail-card target-card">
            <div className="rail-head">
              <div>
                <span className="card-kicker">Zielplaner</span>
                <h2>Deine Wunschnote</h2>
              </div>
              <span className="target-icon">
                <Target size={19} />
              </span>
            </div>
            <label className="goal-field">
              <span>Zielnote</span>
              <select
                value={plan.target.grade.toFixed(1)}
                onChange={(event) => onGoalGradeChange(Number(event.target.value))}
              >
                {GOAL_OPTIONS.map((grade) => (
                  <option key={grade} value={grade.toFixed(1)}>
                    {formatGrade(grade)}
                  </option>
                ))}
              </select>
            </label>
            <div className="target-status">
              {plan.target.achieved ? (
                <div className={`target-result ${plan.targetReached ? 'is-achieved' : ''}`}>
                  <strong>{plan.targetReached ? 'Ziel erreicht' : 'Punkteziel erreicht'}</strong>
                  <span>{plan.target.buffer} P Puffer</span>
                </div>
              ) : (
                <div className="target-result">
                  <strong>Noch {plan.target.missing} P</strong>
                  <span>bis Note {formatGrade(plan.target.grade)}</span>
                </div>
              )}
              <div className="progress">
                <span
                  style={{
                    width: `${Math.min(100, (plan.total / plan.target.requiredTotal) * 100)}%`,
                  }}
                />
              </div>
              <p className="target-meta">
                {plan.total} von {plan.target.requiredTotal} nötigen Punkten
              </p>
            </div>
            <p className="target-hint">
              {plan.target.achieved ? (
                plan.targetReached ? (
                  <>
                    Dein aktueller Stand liegt <strong>{plan.target.buffer} P</strong> über der
                    Wunschnote.
                  </>
                ) : (
                  <>
                    Die Punktzahl reicht für Note {formatGrade(plan.target.grade)}.
                    {plan.complete
                      ? ' Die Bestehensregeln sind aber nicht erfüllt.'
                      : ' Der Abschluss ist noch nicht vollständig – offene Ergebnisse können das Ergebnis noch verändern.'}
                    {!plan.target.blockIReady && forecast?.grade != null
                      ? ` Deine Prognose liegt aktuell bei Note ${formatGrade(forecast.grade)}.`
                      : ''}
                  </>
                )
              ) : !plan.target.blockIReady ? (
                <>
                  Die fehlenden <strong>{plan.target.missing} P</strong> sind aus deinem aktuellen
                  Stand berechnet. Sobald eine gültige Block-I-Punktzahl feststeht (36 bis 40
                  Ergebnisse, mindestens zwei belegte Kurse außerhalb), zeigt der Zielplaner auch,
                  wie viele Punkte du in den Prüfungen brauchst.
                  {forecast?.grade != null
                    ? ` Deine Prognose liegt aktuell bei Note ${formatGrade(forecast.grade)}.`
                    : ''}
                </>
              ) : plan.blockII.missing === 0 ? (
                <>
                  Alle Prüfungen sind eingetragen. Für die Wunschnote fehlen{' '}
                  <strong>{plan.target.missing} P</strong>.
                </>
              ) : !plan.target.reachable ? (
                <>
                  Mit Block I ({plan.blockI.points} P) und den offenen Prüfungen ist die Wunschnote
                  nicht erreichbar – es fehlen <strong>{plan.target.neededExamSum} P</strong> in den
                  Prüfungen, möglich sind höchstens {plan.target.openExams * 15} P.
                </>
              ) : (
                <>
                  Mit Block I ({plan.blockI.points} P) brauchst du in Block II mindestens{' '}
                  <strong>{plan.target.neededBlockII} P</strong>. Davon hast du bereits{' '}
                  {plan.target.blockIIPoints} P – aus den offenen Prüfungen fehlen noch{' '}
                  <strong>{plan.target.neededExamSum} P</strong> (im Schnitt{' '}
                  <strong>{formatPoints(plan.target.neededExamAverage, 1)} P</strong> pro Prüfung).
                </>
              )}
            </p>
          </section>

          <section className="card rail-card rules-card">
            <div className="rail-head">
              <div>
                <span className="card-kicker">Kurz erklärt</span>
                <h2>So wird gerechnet</h2>
              </div>
            </div>
            <ul className="rules-list">
              <li>
                <strong>Halbjahresnote</strong>
                <span>
                  Klausuren zählen 40 % der Halbjahresnote, im Fach Sport 20 %. Die übrigen
                  Leistungen zählen den Rest. Die Kursnote wird auf ganze Punkte gerundet.
                </span>
              </li>
              <li>
                <strong>Block I</strong>
                <span>
                  (P ÷ A) × 40 aus 36 bis 40 Ergebnissen, kaufmännisch gerundet. Die Doppelgewichtung
                  von P1 und P2 ist freiwillig. Pflicht sind zwei Halbjahre Musik oder Kunst und eine
                  Naturwissenschaft über vier Halbjahre; Englisch ist kein Pflichtfach.
                </span>
              </li>
              <li>
                <strong>Block II</strong>
                <span>
                  Fünf Prüfungen zählen je vierfach. Mindestens 100 P, in drei Prüfungen je mindestens
                  5 P – darunter ein eA-Fach; schriftlich mindestens 1 P.
                </span>
              </li>
              <li>
                <strong>Unterkurse</strong>
                <span>
                  Höchstens 20 % der eingebrachten Ergebnisse unter 5 P, keine 0 P. Mindestens zwei
                  belegte Kurse bleiben außen vor.
                </span>
              </li>
              <li>
                <strong>Gesamtnote</strong>
                <span>
                  Zusammen höchstens 900 P. Ab 300 P ist das Abitur bestanden; 823 P ergeben eine 1,0.
                  Die Prognose rechnet nur mit deinen eingetragenen Noten und ihrem Trend.
                </span>
              </li>
            </ul>
            <p className="rail-note">Alle Angaben ohne Gewähr. Deine Schule rechnet im Einzelfall verbindlich.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}
