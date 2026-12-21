import type { CSSProperties } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Plus,
  Printer,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import {
  HALF_YEAR_META,
  HALF_YEARS,
  type AppData,
  type HalfYear,
  type PageId,
  type Subject,
} from '../types';
import type { AbiPlan, ForecastResult } from '../lib/abi';
import { APP_NAME } from '../lib/brand';
import {
  formatGrade,
  formatPoints,
  getHalfYearAverage,
  getHalfYearTrend,
  getSubjectHalfYearStats,
  getSubjectSummary,
  gradeNumberForPoints,
  toneForPoints,
  type Tone,
} from '../lib/grades';
import { Sparkline, TrendChart } from '../components/Charts';
import { AnimatedNumber } from '../components/motion';
import {
  SubjectIcon,
  displayName,
  subjectRoleLabel,
} from '../components/ui';

interface SubjectCardData {
  subject: Subject;
  average: number | null;
  count: number;
  spark: Array<number | null>;
}

function SubjectCard({
  item,
  data,
  active,
  decimals,
  onOpen,
  onAddGrade,
}: {
  item: SubjectCardData;
  data: AppData;
  active: HalfYear;
  decimals: number;
  onOpen: () => void;
  onAddGrade: () => void;
}) {
  const { subject, average, count, spark } = item;
  const tone: Tone | null = average !== null ? toneForPoints(average) : null;
  const cardStyle = { '--subject': subject.color } as CSSProperties;

  return (
    <article
      className="subject-card card"
      style={cardStyle}
      onClick={onOpen}
    >
      <div className="subject-card-top">
        <div className="subject-identity">
          <span className="subject-icon">
            <SubjectIcon icon={subject.icon} />
          </span>
          <div className="subject-name-wrap">
            <h3>
              <button
                type="button"
                className="subject-title-btn"
                onClick={(event) => {
                  event.stopPropagation();
                  onOpen();
                }}
              >
                {subject.name}
              </button>
            </h3>
            <p>{subjectRoleLabel(data, subject.id)}</p>
          </div>
        </div>
        <button
          type="button"
          className="icon-btn subject-add"
          aria-label={`Note in ${subject.name} eintragen`}
          title="Note eintragen"
          onClick={(event) => {
            event.stopPropagation();
            onAddGrade();
          }}
        >
          <Plus size={17} />
        </button>
      </div>

      <div className="subject-card-mid">
        {average !== null ? (
          <>
            <div className="subject-score">
              <span className="score-num">
                <AnimatedNumber value={average} format={(v) => formatPoints(v, decimals)} duration={750} />
              </span>
              <span className="score-unit">P</span>
            </div>
            <span className={`grade-pill tone-${tone ?? 'mid'}`}>
              Ø {formatGrade(gradeNumberForPoints(average))}
            </span>
          </>
        ) : (
          <span className="subject-empty">Noch keine Noten in {active}</span>
        )}
      </div>

      <div className="subject-card-foot">
        <Sparkline values={spark} stroke={subject.color} />
        <span className="subject-count">
          {count === 0 ? 'Keine Einträge' : `${count} ${count === 1 ? 'Note' : 'Noten'}`}
        </span>
      </div>
    </article>
  );
}

export function Dashboard({
  data,
  plan,
  forecast,
  onAddGrade,
  onAddSubject,
  onOpenSubject,
  onNavigate,
  onPrint,
}: {
  data: AppData;
  plan: AbiPlan;
  forecast: ForecastResult | null;
  onAddGrade: (preset?: { subjectId?: string; halfYear?: HalfYear }) => void;
  onAddSubject: () => void;
  onOpenSubject: (subjectId: string) => void;
  onNavigate: (page: PageId) => void;
  onPrint: () => void;
}) {
  const active = data.activeHalfYear;
  const decimals = data.settings.decimals;
  const average = getHalfYearAverage(data, active);
  const trend = getHalfYearTrend(data);
  const activeIndex = HALF_YEARS.indexOf(active);
  const previousHalfYear = activeIndex > 0 ? HALF_YEARS[activeIndex - 1] : null;
  const previousAverage = previousHalfYear
    ? getHalfYearAverage(data, previousHalfYear)
    : null;
  const delta =
    average !== null && previousAverage !== null ? average - previousAverage : null;
  const averageGrade = average !== null ? gradeNumberForPoints(average) : null;
  const gradesInHalfYear = data.grades.filter((grade) => grade.halfYear === active).length;

  const cards: SubjectCardData[] = data.subjects.map((subject) => {
    const stats = getSubjectHalfYearStats(data, subject.id, active);
    const summary = getSubjectSummary(data, subject.id);
    return {
      subject,
      average: stats.average,
      count: stats.count,
      spark: HALF_YEARS.map((halfYear) => summary.perHalfYear[halfYear].average),
    };
  });
  const sortedCards = [...cards].sort((a, b) => {
    if (a.average === null && b.average === null) return 0;
    if (a.average === null) return 1;
    if (b.average === null) return -1;
    return b.average - a.average;
  });
  const graded = sortedCards.filter((item) => item.average !== null);
  const best = graded[0];
  const focus = graded.length > 1 ? graded[graded.length - 1] : null;
  const overall = graded.length > 0
    ? graded.reduce((sum, item) => sum + (item.average ?? 0), 0) / graded.length
    : null;

  const profileName = displayName(data.settings.profileName);
  const firstName = profileName.split(/\s+/)[0];
  const greeting = firstName ? `Hallo, ${firstName}.` : 'Hallo.';
  const avgForBar = (value: number | null) =>
    value === null ? 0 : Math.max(6, Math.min(100, (value / 15) * 100));
  const abiStatus = plan.complete
    ? plan.passed
      ? 'Bestanden'
      : 'Nicht bestanden'
    : 'Noch offen';
  const abiStatusTone = plan.complete ? (plan.passed ? 'ok' : 'fail') : 'warn';
  const abiGrade = plan.grade;
  const abiCurrentPoints = abiGrade === null && plan.hasAnyResults ? plan.total : null;
  const abiBlockI = plan.currentBlockIPoints;
  const abiBlockII = plan.blockII.total;
  const abiSub = plan.target.achieved
    ? plan.targetReached
      ? `Ziel erreicht · ${plan.target.buffer} P Puffer · ${plan.total} von 900 P`
      : plan.complete
        ? `Punkteziel erreicht · Bestehensregeln nicht erfüllt · ${plan.total} von 900 P`
        : `Punkteziel erreicht · Abschluss noch offen · ${plan.total} von 900 P`
    : `Noch ${plan.target.missing} P bis zum Ziel · ${plan.total} von 900 P`;

  return (
    <div key={active} className="page dashboard-page">
      <div className="page-header">
        <div>
          <div className="page-title-row">
            <h1>{greeting}</h1>
          </div>
          <p>
            Dein Überblick für {HALF_YEAR_META[active].long} · {data.subjects.length}{' '}
            {data.subjects.length === 1 ? 'Fach' : 'Fächer'}
          </p>
        </div>
        <div className="page-actions">
          <button type="button" className="btn btn-ghost" onClick={onPrint}>
            <Printer size={17} aria-hidden="true" />
            Bericht drucken
          </button>
        </div>
      </div>

      <section className="dash-top">
        <div className="hero-card">
          <div className="hero-glow" aria-hidden="true" />
          <div className="hero-content">
            <div className="hero-eyebrow">
              <span className="hero-dot" aria-hidden="true" />
              Dein Schnitt · {active} · {HALF_YEAR_META[active].sub}
            </div>
            <div className="hero-number-row">
              <span className="hero-number">
                {average !== null ? (
                  <AnimatedNumber value={average} format={(v) => formatPoints(v, decimals)} duration={1050} />
                ) : (
                  '–'
                )}
              </span>
              <span className="hero-unit">/ 15 P</span>
            </div>
            <div className="hero-meta">
              {averageGrade !== null ? (
                <span className="hero-grade">Note {formatGrade(averageGrade)}</span>
              ) : (
                <span className="hero-grade is-muted">Noch keine Noten</span>
              )}
              {delta !== null && (
                <span className={`hero-delta ${delta >= 0.005 ? 'is-up' : delta <= -0.005 ? 'is-down' : ''}`}>
                  {delta >= 0.005 ? (
                    <TrendingUp size={15} aria-hidden="true" />
                  ) : delta <= -0.005 ? (
                    <TrendingDown size={15} aria-hidden="true" />
                  ) : null}
                  {delta >= 0.005 ? '+' : delta <= -0.005 ? '−' : ''}
                  {formatPoints(Math.abs(delta), decimals)} P zu {previousHalfYear}
                </span>
              )}
            </div>
            <p className="hero-foot">
              {graded.length > 0
                ? `aus ${graded.length} ${graded.length === 1 ? 'Fach' : 'Fächern'} · ${gradesInHalfYear} ${gradesInHalfYear === 1 ? 'Note' : 'Noten'} in ${active}`
                : 'Trage deine erste Note ein, um deinen Schnitt zu sehen.'}
            </p>
            {data.subjects.length === 0 && (
              <button
                type="button"
                className="btn btn-accent btn-sm hero-cta"
                onClick={onAddSubject}
              >
                <Plus size={16} aria-hidden="true" />
                Erstes Fach anlegen
              </button>
            )}
          </div>

          <div className="hero-bars" aria-hidden="true">
            {trend.map((point, index) => (
              <div
                key={point.halfYear}
                className={`hero-bar-col ${point.halfYear === active ? 'is-active' : ''}`}
                title={point.average !== null ? `${point.halfYear}: ${formatPoints(point.average, decimals)} P` : `${point.halfYear}: keine Daten`}
              >
                <span className="hero-bar-value">
                  {point.average !== null ? formatPoints(point.average, decimals) : '–'}
                </span>
                <div className="hero-bar-track">
                  <div
                    className="hero-bar-fill"
                    style={{ height: `${avgForBar(point.average)}%` }}
                  />
                </div>
                <span className="hero-bar-label">{point.halfYear}</span>
                <span className="hero-bar-index">{String(index + 1).padStart(2, '0')}</span>
              </div>
            ))}
          </div>
        </div>

        <section className="card abi-mini">
          <div className="abi-mini-head">
            <div>
              <span className="card-kicker">Abitur im Blick</span>
              <h2>Dein Ziel {formatGrade(plan.target.grade)}</h2>
            </div>
            <button
              type="button"
              className="icon-btn"
              aria-label="Abiturplaner öffnen"
              onClick={() => onNavigate('abitur')}
            >
              <ArrowUpRight size={19} />
            </button>
          </div>

          <div className="abi-mini-grade-row">
            <div className="abi-mini-current">
              <span className="abi-mini-current-label">Aktueller Stand</span>
              <span className="abi-mini-grade">
                {abiGrade !== null ? (
                  <AnimatedNumber value={abiGrade} format={formatGrade} duration={1100} from={6} />
                ) : abiCurrentPoints !== null ? (
                  <>
                    <AnimatedNumber
                      value={abiCurrentPoints}
                      format={(v) => String(Math.round(v))}
                      duration={1100}
                    />
                    <small className="abi-mini-grade-unit">P</small>
                  </>
                ) : (
                  '–'
                )}
              </span>
            </div>
            <span className={`status-pill is-${abiStatusTone}`}>{abiStatus}</span>
          </div>
          <p className="abi-mini-sub">{abiSub}</p>

          <div className="abi-mini-bars">
            <div className="abi-mini-bar">
              <div className="row-between">
                <span>Block I</span>
                <strong>
                  {abiBlockI !== null ? (
                    <AnimatedNumber value={abiBlockI} format={(v) => String(Math.round(v))} duration={900} />
                  ) : (
                    '–'
                  )}
                  <small> / 600 P</small>
                </strong>
              </div>
              <div className="progress">
                <span
                  style={{
                    width: `${abiBlockI !== null ? Math.min(100, (abiBlockI / 600) * 100) : 0}%`,
                  }}
                />
              </div>
            </div>
            <div className="abi-mini-bar">
              <div className="row-between">
                <span>Block II</span>
                <strong>
                  <AnimatedNumber value={abiBlockII} format={(v) => String(Math.round(v))} duration={900} />
                  <small> / 300 P</small>
                </strong>
              </div>
              <div className="progress">
                <span style={{ width: `${Math.min(100, (abiBlockII / 300) * 100)}%` }} />
              </div>
            </div>
          </div>

          {!plan.complete && (
            <div className={`abi-mini-forecast ${forecast ? '' : 'is-empty'}`}>
              <span>
                Prognose
                <small>Hochrechnung mit Trend</small>
              </span>
              <strong>
                {!forecast
                  ? 'Noch keine Noten'
                  : forecast.passed === null
                    ? 'Nicht möglich'
                    : forecast.passed
                      ? `Note ${formatGrade(forecast.grade as number)} · ${forecast.total} P`
                      : 'Nicht bestanden'}
              </strong>
            </div>
          )}

          <button
            type="button"
            className="btn btn-soft btn-full"
            onClick={() => onNavigate('abitur')}
          >
            Abiturplaner öffnen
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </section>
      </section>

      <section className="dash-main">
        <div className="subjects-column">
          <div className="section-head">
            <div>
              <span className="card-kicker">Fächer</span>
              <h2>Deine Fächer in {active}</h2>
            </div>
            <button
              type="button"
              className="link-btn"
              onClick={() => onNavigate('faecher')}
            >
              Alle Fächer
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>

          {data.subjects.length === 0 ? (
            <div className="card empty-card">
              <span className="empty-card-icon">
                <Plus size={24} aria-hidden="true" />
              </span>
              <h3>Lege dein erstes Fach an</h3>
              <p>
                Wähle eine Vorlage oder erstelle ein eigenes Fach. Danach trägst du deine Noten
                im 15-Punkte-System ein.
              </p>
              <button type="button" className="btn btn-primary" onClick={onAddSubject}>
                <Plus size={17} aria-hidden="true" />
                Fach hinzufügen
              </button>
            </div>
          ) : (
            <div className="subject-grid">
              {sortedCards.map((item) => (
                <SubjectCard
                  key={item.subject.id}
                  item={item}
                  data={data}
                  active={active}
                  decimals={decimals}
                  onOpen={() => onOpenSubject(item.subject.id)}
                  onAddGrade={() => onAddGrade({ subjectId: item.subject.id, halfYear: active })}
                />
              ))}
            </div>
          )}
        </div>

        <aside className="dash-rail">
          <section className="card rail-card trend-card">
            <div className="rail-head">
              <div>
                <span className="card-kicker">Verlauf</span>
                <h3>Dein Schnitt je Halbjahr</h3>
              </div>
              <span className="soft-badge">
                Ø {overall !== null ? formatPoints(overall, decimals) : '–'} P
              </span>
            </div>
            <TrendChart points={trend} activeHalfYear={active} decimals={decimals} />
            <p className="rail-foot">
              {activeIndex >= 0
                ? `Aktives Halbjahr: ${HALF_YEAR_META[active].label} · ${HALF_YEAR_META[active].sub}`
                : ''}
            </p>
          </section>

          <section className="card rail-card focus-card">
            <div className="rail-head">
              <div>
                <span className="card-kicker">Fokus</span>
                <h3>Stärken & Hebel</h3>
              </div>
            </div>
            {best ? (
              <>
                <div className="focus-item">
                  <span className="focus-tag is-good">Stärke</span>
                  <div className="focus-main">
                    <span
                      className="subject-chip"
                      style={{ '--subject': best.subject.color } as CSSProperties}
                    >
                      <SubjectIcon icon={best.subject.icon} size={16} />
                    </span>
                    <div>
                      <strong>{best.subject.name}</strong>
                      <small>
                        {formatPoints(best.average ?? 0, decimals)} P · Note{' '}
                        {formatGrade(gradeNumberForPoints(best.average ?? 0))}
                      </small>
                    </div>
                  </div>
                </div>
                {focus && (
                  <div className="focus-item">
                    <span className="focus-tag is-accent">Hebel</span>
                    <div className="focus-main">
                      <span
                        className="subject-chip"
                        style={{ '--subject': focus.subject.color } as CSSProperties}
                      >
                        <SubjectIcon icon={focus.subject.icon} size={16} />
                      </span>
                      <div>
                        <strong>{focus.subject.name}</strong>
                        <small>
                          {formatPoints(focus.average ?? 0, decimals)} P · hier bringt jede
                          Verbesserung am meisten
                        </small>
                      </div>
                    </div>
                  </div>
                )}
                <p className="rail-note">
                  {focus
                    ? `Der Unterschied zwischen Stärke und Hebel beträgt ${formatPoints(
                        (best.average ?? 0) - (focus.average ?? 0),
                        decimals,
                      )} Punkte.`
                    : 'Noch zu wenige Fächer für einen Vergleich.'}
                </p>
              </>
            ) : (
              <p className="rail-note is-empty">
                Sobald du Noten einträgst, zeigt {APP_NAME} hier deine stärksten Fächer und den
                größten Hebel.
              </p>
            )}
          </section>
        </aside>
      </section>
    </div>
  );
}
