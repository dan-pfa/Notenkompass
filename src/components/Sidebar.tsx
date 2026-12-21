import {
  BookOpen,
  Calculator,
  Cloud,
  GraduationCap,
  LayoutDashboard,
  Monitor,
  Settings2,
  type LucideIcon,
} from 'lucide-react';
import type { AppData, PageId } from '../types';
import { APP_NAME, APP_SLUG } from '../lib/brand';
import { displayName, getInitials } from './ui';

const NAV_ITEMS: Array<{ id: PageId; label: string; icon: LucideIcon }> = [
  { id: 'uebersicht', label: 'Übersicht', icon: LayoutDashboard },
  { id: 'faecher', label: 'Fächer', icon: BookOpen },
  { id: 'abitur', label: 'Abitur', icon: GraduationCap },
  { id: 'werkzeuge', label: 'Werkzeuge', icon: Calculator },
  { id: 'einstellungen', label: 'Einstellungen', icon: Settings2 },
];

export function Sidebar({
  data,
  page,
  signedIn,
  onNavigate,
}: {
  data: AppData;
  page: PageId;
  signedIn: boolean;
  onNavigate: (page: PageId) => void;
}) {
  const name = displayName(data.settings.profileName) || 'Dein Profil';

  return (
    <aside className="sidebar">
      <button
        type="button"
        className="brand"
        onClick={() => onNavigate('uebersicht')}
        aria-label={`${APP_NAME} – zur Übersicht`}
      >
        <span className="brand-mark" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="brand-text">
          <span className="brand-word">
            {APP_SLUG}<span className="brand-dot">.</span>
          </span>
          <span className="brand-sub">Oberstufe</span>
        </span>
      </button>

      <nav className="nav" aria-label="Hauptnavigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`nav-item ${page === item.id ? 'is-active' : ''}`}
              aria-current={page === item.id ? 'page' : undefined}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={19} strokeWidth={1.9} aria-hidden="true" />
              <span>{item.label}</span>
              {item.id === 'abitur' && (
                <span className="nav-tag" aria-hidden="true">
                  15 P
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-foot">
        <button
          type="button"
          className="profile-card"
          onClick={() => onNavigate('einstellungen')}
          aria-label="Profil und Einstellungen öffnen"
        >
          <span className="avatar">{getInitials(name)}</span>
          <span className="profile-text">
            <strong>{name}</strong>
            <small>Abitur {data.settings.abiYear}</small>
          </span>
        </button>
        <p className="privacy-note">
          {signedIn ? (
            <>
              <Cloud size={13} aria-hidden="true" />
              Synchronisiert über dein Konto
            </>
          ) : (
            <>
              <Monitor size={13} aria-hidden="true" />
              Lokal in diesem Browser gespeichert
            </>
          )}
        </p>
      </div>
    </aside>
  );
}
