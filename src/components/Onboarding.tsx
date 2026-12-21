import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowRight, Cloud, ShieldCheck } from 'lucide-react';
import { SUBJECT_TRACKS, type SubjectTrack } from '../types';
import { INITIAL_SUBJECTS } from '../lib/storage';
import { APP_NAME } from '../lib/brand';
import { SubjectIcon } from './ui';

const TRACK_TITLES: Record<SubjectTrack, string> = {
  LK: 'Leistungskurse',
  GK: 'Grundkurse',
  WPF: 'Wahlpflichtfächer',
};

export function Onboarding({
  onComplete,
  onOpenAuth,
}: {
  onComplete: (name: string) => void;
  onOpenAuth?: () => void;
}) {
  const [name, setName] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const trimmed = name.trim();

  // Fokus ohne Scrollen: Auf dem Handy bleibt die Begrüßung zuerst sichtbar.
  useEffect(() => {
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (trimmed) onComplete(trimmed.slice(0, 80));
  };

  return (
    <main className="onboarding">
      <div className="onboarding-card">
        <section className="onboarding-intro">
          <div className="onboarding-brand">
            <span className="brand-mark" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <span className="brand-text">
              <span className="brand-word">
                notenkompass<span className="brand-dot">.</span>
              </span>
              <span className="brand-sub">Oberstufe</span>
            </span>
          </div>

          <div className="onboarding-lead">
            <span className="onboarding-kicker">15-Punkte-System · Sachsen-Anhalt</span>
            <h1>
              Dein Weg zum <em>Abitur</em>, klar und auf einen Blick.
            </h1>
            <p>
              Noten erfassen, gewichtete Schnitte sehen und Block I sowie Block II planen. Dein
              Stand wird automatisch gespeichert – im Browser und mit Konto auf deinen Geräten.
            </p>
          </div>

          <div className="onboarding-subjects">
            <span className="onboarding-subjects-title">Deine Fächer sind vorbereitet</span>
            {SUBJECT_TRACKS.map((track) => (
              <div className="onboarding-track" key={track}>
                <span className="track-badge">{track}</span>
                <div>
                  <strong>{TRACK_TITLES[track]}</strong>
                  <p>
                    {INITIAL_SUBJECTS.filter((subject) => subject.track === track)
                      .map((subject) => subject.name)
                      .join(' · ')}
                  </p>
                </div>
              </div>
            ))}
            <p className="onboarding-note">
              {INITIAL_SUBJECTS.slice(0, 4).map((subject) => (
                <span className="onboarding-note-icon" key={subject.id} aria-hidden="true">
                  <SubjectIcon icon={subject.icon} size={14} />
                </span>
              ))}
              Start ohne Beispielnoten: Deine Notenliste ist noch leer.
            </p>
          </div>
        </section>

        <section className="onboarding-panel">
          <span className="onboarding-step">Willkommen</span>
          <h2>Wie heißt du?</h2>
          <p className="onboarding-panel-text">
            Mit deinem Namen begrüßen wir dich in {APP_NAME}. Du kannst ihn später in den
            Einstellungen ändern.
          </p>

          <form className="onboarding-form" onSubmit={handleSubmit}>
            <label className="field">
              <span className="field-label">Dein Name</span>
              <input
                ref={inputRef}
                type="text"
                value={name}
                autoComplete="name"
                maxLength={80}
                placeholder="Vor- und Nachname"
                aria-describedby="onboarding-name-hint"
                onChange={(event) => setName(event.target.value)}
              />
            </label>
            <p id="onboarding-name-hint" className="field-hint">
              Dein Name wird gespeichert und kann jederzeit geändert werden.
            </p>
            <button type="submit" className="btn btn-primary btn-full" disabled={!trimmed}>
              {APP_NAME} starten
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          </form>

          <p className="onboarding-privacy">
            <ShieldCheck size={14} aria-hidden="true" />
            Im Browser gespeichert · mit Konto auf allen Geräten · keine Beispielnoten.
          </p>

          {onOpenAuth && (
            <div className="auth-local">
              <button type="button" className="btn btn-ghost btn-full" onClick={onOpenAuth}>
                <Cloud size={15} aria-hidden="true" />
                Mit Konto anmelden
              </button>
              <p className="field-hint">
                Du hast schon ein Konto? Melde dich an, um deinen Stand von deinen Geräten zu laden.
              </p>
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
