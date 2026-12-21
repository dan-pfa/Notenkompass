import { useRef, type ChangeEvent } from 'react';
import {
  Cloud,
  Download,
  LogOut,
  Minus,
  Monitor,
  Moon,
  Plus,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
} from 'lucide-react';
import type { AppData, GradeGroup, Settings as SettingsType, ThemeSetting } from '../types';
import { EXAM_GROUP_ID, formatNumber } from '../lib/grades';
import type { CloudSaveStatus } from '../lib/cloud';
import { getInitials } from '../components/ui';

const THEME_OPTIONS: Array<{ id: ThemeSetting; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Hell', icon: Sun },
  { id: 'dark', label: 'Dunkel', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

export function SettingsPage({
  data,
  signedIn,
  cloudConfigured,
  accountEmail,
  saveStatus,
  localSaveFailed,
  signingOut,
  onRetrySave,
  onRetryLocalSave,
  onSignOut,
  onOpenAuth,
  onUpdateSettings,
  onUpdateGroup,
  onAddGroup,
  onDeleteGroup,
  onExport,
  onImport,
  onClearAll,
}: {
  data: AppData;
  signedIn: boolean;
  cloudConfigured: boolean;
  accountEmail: string;
  saveStatus: CloudSaveStatus;
  localSaveFailed: boolean;
  signingOut: boolean;
  onRetrySave: () => void;
  onRetryLocalSave: () => void;
  onSignOut: () => void;
  onOpenAuth: () => void;
  onUpdateSettings: (patch: Partial<SettingsType>) => void;
  onUpdateGroup: (id: string, patch: Partial<Pick<GradeGroup, 'name' | 'weight'>>) => void;
  onAddGroup: () => void;
  onDeleteGroup: (id: string) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onClearAll: () => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const name = data.settings.profileName;
  const saveStatusText =
    saveStatus === 'saved'
      ? 'Alles gespeichert'
      : saveStatus === 'saving'
        ? 'Speichert in die Cloud…'
        : 'Speichern fehlgeschlagen – prüfe deine Verbindung.';

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) onImport(file);
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Einstellungen</h1>
          <p>Profil, Gewichtung, Darstellung und deine Daten an einem Ort.</p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="card settings-card">
          <div className="settings-head">
            <div>
              <span className="card-kicker">Profil</span>
              <h2>Deine Angaben</h2>
            </div>
          </div>
          <div className="profile-editor">
            <span className="avatar avatar-lg">{getInitials(name)}</span>
            <p>
              {signedIn
                ? 'Diese Angaben werden in deinem Konto gespeichert.'
                : 'Diese Angaben werden in diesem Browser gespeichert.'}{' '}
              Der Vorname wird für die Begrüßung auf der Übersicht verwendet.
            </p>
          </div>
          <div className="form-grid two">
            <label className="field field-wide">
              <span className="field-label">Name</span>
              <input
                type="text"
                value={name}
                maxLength={80}
                placeholder="Dein Name"
                onChange={(event) => onUpdateSettings({ profileName: event.target.value })}
              />
            </label>
            <label className="field field-short">
              <span className="field-label">Abiturjahr</span>
              <input
                type="text"
                inputMode="numeric"
                value={data.settings.abiYear}
                maxLength={4}
                placeholder="2027"
                onChange={(event) =>
                  onUpdateSettings({ abiYear: event.target.value.replace(/\D/g, '') })
                }
              />
            </label>
          </div>
          <label className="field">
            <span className="field-label">
              Schule <small className="optional">optional</small>
            </span>
            <input
              type="text"
              value={data.settings.school}
              maxLength={120}
              placeholder="z. B. Gymnasium in Sachsen-Anhalt"
              onChange={(event) => onUpdateSettings({ school: event.target.value })}
            />
          </label>
        </section>

        <section className="card settings-card">
          <div className="settings-head">
            <div>
              <span className="card-kicker">Darstellung</span>
              <h2>Aussehen & Anzeige</h2>
            </div>
          </div>

          <div className="field">
            <span className="field-label">Design</span>
            <div className="theme-tiles" role="group" aria-label="Design auswählen">
              {THEME_OPTIONS.map((option) => {
                const Icon = option.icon;
                return (
                  <button
                    key={option.id}
                    type="button"
                    className={`theme-tile ${data.settings.theme === option.id ? 'is-active' : ''}`}
                    aria-pressed={data.settings.theme === option.id}
                    onClick={() => onUpdateSettings({ theme: option.id })}
                  >
                    <Icon size={19} aria-hidden="true" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="field">
            <span className="field-label">Nachkommastellen bei Punkteschnitten</span>
            <div className="segmented" role="group" aria-label="Nachkommastellen">
              {[1, 2].map((decimals) => (
                <button
                  key={decimals}
                  type="button"
                  className={data.settings.decimals === decimals ? 'is-active' : ''}
                  aria-pressed={data.settings.decimals === decimals}
                  onClick={() => onUpdateSettings({ decimals: decimals as 1 | 2 })}
                >
                  {decimals} {decimals === 1 ? 'Stelle' : 'Stellen'}
                </button>
              ))}
            </div>
            <small className="field-hint">
              Gilt nur für die Anzeige. Kursnoten in Block I werden immer auf ganze Punkte gerundet.
            </small>
          </div>
        </section>

        <section className="card settings-card">
          <div className="settings-head">
            <div>
              <span className="card-kicker">Notengruppen</span>
              <h2>Gewichtung</h2>
            </div>
            <span className="soft-badge">gilt für alle Fächer</span>
          </div>
          <p className="settings-desc">
            Klausuren zählen in der Qualifikationsphase fest 40 % der Halbjahresnote, im Fach
            Sport 20 %. Die übrigen Notengruppen werden relativ zueinander gewichtet.
          </p>

          <div className="group-list">
            {data.groups.map((group) => {
              const usage = data.grades.filter((grade) => grade.groupId === group.id).length;
              const fixed = group.id === EXAM_GROUP_ID;
              return (
                <div className={`group-row ${fixed ? 'is-fixed' : ''}`} key={group.id}>
                  {fixed ? (
                    <span className="group-fixed-name">{group.name}</span>
                  ) : (
                    <input
                      type="text"
                      className="group-name-input"
                      aria-label="Name der Notengruppe"
                      value={group.name}
                      maxLength={30}
                      onChange={(event) => onUpdateGroup(group.id, { name: event.target.value })}
                      onBlur={() => {
                        if (!group.name.trim()) onUpdateGroup(group.id, { name: 'Gruppe' });
                      }}
                    />
                  )}
                  {fixed ? (
                    <span className="group-fixed" title="Fest gewichtet nach RdErl. Leistungsbewertung Nr. 4.1.10">
                      40 % · Sport 20 %
                    </span>
                  ) : (
                    <div className="weight-stepper">
                      <button
                        type="button"
                        aria-label={`Gewicht von ${group.name || 'Gruppe'} verringern`}
                        disabled={group.weight <= 0.5}
                        onClick={() =>
                          onUpdateGroup(group.id, { weight: Math.max(0.5, group.weight - 0.5) })
                        }
                      >
                        <Minus size={14} aria-hidden="true" />
                      </button>
                      <span>
                        {formatNumber(group.weight, Number.isInteger(group.weight) ? 0 : 1)}×
                      </span>
                      <button
                        type="button"
                        aria-label={`Gewicht von ${group.name || 'Gruppe'} erhöhen`}
                        disabled={group.weight >= 10}
                        onClick={() =>
                          onUpdateGroup(group.id, { weight: Math.min(10, group.weight + 0.5) })
                        }
                      >
                        <Plus size={14} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                  <span className="group-usage">
                    {usage} {usage === 1 ? 'Note' : 'Noten'}
                  </span>
                  {!fixed && (
                    <button
                      type="button"
                      className="icon-btn icon-btn-sm icon-btn-danger"
                      aria-label={`Notengruppe ${group.name || 'Gruppe'} löschen`}
                      title={
                        data.groups.length <= 1
                          ? 'Mindestens eine Notengruppe bleibt'
                          : 'Gruppe löschen'
                      }
                      disabled={data.groups.length <= 1}
                      onClick={() => onDeleteGroup(group.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          <button type="button" className="btn btn-soft btn-sm" onClick={onAddGroup}>
            <Plus size={16} aria-hidden="true" />
            Gruppe hinzufügen
          </button>
          <p className="tool-note">
            Die Klausur-Gruppe bleibt fest erhalten. Beim Löschen einer anderen Gruppe werden ihre
            Noten in die erste verbleibende Gruppe verschoben.
          </p>
        </section>

        <section className="card settings-card">
          <div className="settings-head">
            <div>
              <span className="card-kicker">Konto & Cloud</span>
              <h2>{signedIn ? 'Deine Noten in der Cloud' : 'Speicherung in deinem Browser'}</h2>
            </div>
          </div>

          <div className="local-callout">
            <span className="local-callout-icon">
              <ShieldCheck size={21} aria-hidden="true" />
            </span>
            <p>
              {signedIn
                ? 'Deine Noten, Fächer und Einstellungen werden in deinem Konto gespeichert. Melde dich auf einem anderen Gerät an, um denselben Stand zu sehen. Nur du siehst deine Daten.'
                : 'Ohne Konto bleiben deine Noten, Fächer und Einstellungen in diesem Browser gespeichert. Melde dich an, wenn du sie auch auf anderen Geräten nutzen willst.'}
            </p>
          </div>

          {signedIn ? (
            <div className="account-card">
              <span className="avatar">{getInitials(name)}</span>
              <div className="account-text">
                <strong>{accountEmail}</strong>
                <span className={`account-status ${saveStatus === 'error' ? 'is-error' : ''}`}>
                  <Cloud size={13} aria-hidden="true" />
                  {saveStatusText}
                </span>
                {saveStatus === 'error' && (
                  <button type="button" className="link-btn account-retry" onClick={onRetrySave}>
                    Erneut speichern
                  </button>
                )}
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={signingOut}
                onClick={onSignOut}
              >
                <LogOut size={15} aria-hidden="true" />
                {signingOut ? 'Melde ab…' : 'Abmelden'}
              </button>
            </div>
          ) : (
            <div className="account-card">
              <span className="avatar" aria-hidden="true">
                <Monitor size={16} />
              </span>
              <div className="account-text">
                <strong>Nur auf diesem Gerät</strong>
                <span className={`account-status ${localSaveFailed ? 'is-error' : ''}`}>
                  <Monitor size={13} aria-hidden="true" />
                  {localSaveFailed
                    ? 'Speichern im Browser fehlgeschlagen'
                    : 'Im Browser gespeichert'}
                </span>
                {localSaveFailed && (
                  <button
                    type="button"
                    className="link-btn account-retry"
                    onClick={onRetryLocalSave}
                  >
                    Erneut speichern
                  </button>
                )}
              </div>
              {cloudConfigured && (
                <button type="button" className="btn btn-soft btn-sm" onClick={onOpenAuth}>
                  <Cloud size={15} aria-hidden="true" />
                  Mit Konto anmelden
                </button>
              )}
            </div>
          )}
          {!signedIn && localSaveFailed && (
            <p className="tool-note">
              Der Speicher dieses Browsers ist voll oder blockiert. Deine Änderungen bleiben nur
              für diese Sitzung erhalten. Prüfe den Speicherplatz oder exportiere ein Backup.
            </p>
          )}
          {!signedIn && !cloudConfigured && (
            <p className="tool-note">
              Die Anmeldung ist für diese App noch nicht eingerichtet. Deine Noten werden weiterhin
              in diesem Browser gespeichert.
            </p>
          )}

          <div className="settings-subhead">
            <span className="card-kicker">Backup</span>
            <p className="settings-desc">
              Sichere deine Daten zusätzlich als JSON-Datei oder spiele ein Backup ein.
            </p>
          </div>

          <div className="data-actions">
            <button type="button" className="btn btn-soft" onClick={onExport}>
              <Download size={17} aria-hidden="true" />
              Backup exportieren
            </button>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload size={17} aria-hidden="true" />
              Backup importieren
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={handleFileChange}
            />
            <button type="button" className="btn btn-danger-ghost" onClick={onClearAll}>
              <Trash2 size={17} aria-hidden="true" />
              Alle Daten löschen
            </button>
          </div>
          <p className="tool-note">
            Backups sind JSON-Dateien mit Fächern, Noten, Prüfungen, Gruppen und Einstellungen.
            {signedIn
              ? ' Änderungen werden automatisch in deinem Konto gespeichert.'
              : ' Änderungen werden automatisch in diesem Browser gespeichert.'}
          </p>
        </section>
      </div>
    </div>
  );
}
