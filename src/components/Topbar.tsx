import { Moon, Plus, Sun } from 'lucide-react';
import {
  HALF_YEAR_META,
  HALF_YEARS,
  type HalfYear,
  type PageId,
  type ThemeSetting,
} from '../types';
import { APP_SLUG } from '../lib/brand';

const PAGE_LABELS: Record<PageId, string> = {
  uebersicht: 'Übersicht',
  faecher: 'Fächer',
  abitur: 'Abiturplaner',
  werkzeuge: 'Werkzeuge',
  einstellungen: 'Einstellungen',
};

export function Topbar({
  page,
  activeHalfYear,
  resolvedTheme,
  onHalfYearChange,
  onAddGrade,
  onThemeChange,
}: {
  page: PageId;
  activeHalfYear: HalfYear;
  resolvedTheme: 'light' | 'dark';
  onHalfYearChange: (halfYear: HalfYear) => void;
  onAddGrade: () => void;
  onThemeChange: (theme: ThemeSetting) => void;
}) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <span className="mobile-brand" aria-hidden="true">
          {APP_SLUG}<span>.</span>
        </span>
        <div className="topbar-title">
          <span key={page}>{PAGE_LABELS[page]}</span>
          <small>15-Punkte-System · Sachsen-Anhalt</small>
        </div>
      </div>

      <div className="topbar-right">
        <div className="hy-switcher" role="group" aria-label="Halbjahr wählen">
          {HALF_YEARS.map((halfYear) => (
            <button
              key={halfYear}
              type="button"
              className={activeHalfYear === halfYear ? 'is-active' : ''}
              aria-pressed={activeHalfYear === halfYear}
              title={HALF_YEAR_META[halfYear].long}
              onClick={() => onHalfYearChange(halfYear)}
            >
              <span>{halfYear}</span>
              <small>{HALF_YEAR_META[halfYear].sub}</small>
            </button>
          ))}
        </div>

        <button
          type="button"
          className="icon-btn topbar-theme"
          aria-label={resolvedTheme === 'dark' ? 'Zum hellen Design wechseln' : 'Zum dunklen Design wechseln'}
          title={resolvedTheme === 'dark' ? 'Helles Design' : 'Dunkles Design'}
          onClick={() => onThemeChange(resolvedTheme === 'dark' ? 'light' : 'dark')}
        >
          {resolvedTheme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>

        <button
          type="button"
          className="btn btn-primary topbar-add"
          aria-label="Note eintragen"
          onClick={onAddGrade}
        >
          <Plus size={18} aria-hidden="true" />
          <span className="add-label">Note eintragen</span>
          <span className="add-label-short">Note</span>
        </button>
      </div>
    </header>
  );
}
