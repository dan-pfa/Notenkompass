import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, ArrowRight, Cloud, Database, ShieldCheck } from 'lucide-react';

type AuthMode = 'login' | 'signup';

export interface AuthScreenProps {
  onSignIn?: (email: string, password: string) => Promise<void>;
  onSignUp?: (email: string, password: string) => Promise<{ needsEmailConfirmation: boolean }>;
  onContinueLocal?: () => void;
}

export function AuthScreen({ onSignIn, onSignUp, onContinueLocal }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailRef.current?.focus();
  }, []);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError('Bitte gib eine gültige E-Mail-Adresse ein.');
      return;
    }
    if (password.length < 6) {
      setError('Das Passwort braucht mindestens 6 Zeichen.');
      return;
    }
    if (!onSignIn || !onSignUp) {
      setError('Die Anmeldung ist nicht eingerichtet.');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      if (mode === 'login') {
        await onSignIn(cleanEmail, password);
      } else {
        const result = await onSignUp(cleanEmail, password);
        if (result.needsEmailConfirmation) {
          setNotice(
            'Wir haben dir eine E-Mail geschickt. Bestätige deine Adresse und melde dich danach an.',
          );
          setMode('login');
          setPassword('');
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Das hat nicht geklappt. Versuche es bitte erneut.',
      );
    } finally {
      setBusy(false);
    }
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
            <span className="onboarding-kicker">Dein Konto · Optional</span>
            <h1>
              Deine Noten auf jedem <em>Gerät</em>.
            </h1>
            <p>
              Melde dich an, um deine Fächer, Noten und Abiturplanung in deinem Konto zu speichern
              und auf Handy, Tablet und Computer zu nutzen. Ohne Konto bleiben deine Noten in
              diesem Browser.
            </p>
          </div>

          <div className="onboarding-subjects">
            <span className="onboarding-subjects-title">Mit einem Konto</span>
            <div className="onboarding-track">
              <span className="onboarding-note-icon" aria-hidden="true">
                <Cloud size={14} />
              </span>
              <div>
                <strong>Auf jedem Gerät verfügbar</strong>
                <p>Handy, Tablet und Computer laden denselben Stand.</p>
              </div>
            </div>
            <div className="onboarding-track">
              <span className="onboarding-note-icon" aria-hidden="true">
                <ShieldCheck size={14} />
              </span>
              <div>
                <strong>Nur für dich sichtbar</strong>
                <p>Deine Noten sind durch Anmeldung und Datenbankregeln geschützt.</p>
              </div>
            </div>
            <div className="onboarding-track">
              <span className="onboarding-note-icon" aria-hidden="true">
                <Database size={14} />
              </span>
              <div>
                <strong>Automatisch gespeichert</strong>
                <p>Jede Änderung landet in deiner Datenbank.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="onboarding-panel">
          <span className="onboarding-step">
                {mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
              </span>
              <h2>{mode === 'login' ? 'Willkommen zurück' : 'Dein Konto'}</h2>
              <p className="onboarding-panel-text">
                {mode === 'login'
                  ? 'Melde dich an, um deinen gespeicherten Stand auf diesem Gerät zu laden.'
                  : 'Erstelle ein Konto. Danach werden deine Noten automatisch in der Datenbank gespeichert.'}
              </p>

              <div className="segmented auth-switch" role="group" aria-label="Anmeldeart">
                <button
                  type="button"
                  className={mode === 'login' ? 'is-active' : ''}
                  aria-pressed={mode === 'login'}
                  onClick={() => switchMode('login')}
                >
                  Anmelden
                </button>
                <button
                  type="button"
                  className={mode === 'signup' ? 'is-active' : ''}
                  aria-pressed={mode === 'signup'}
                  onClick={() => switchMode('signup')}
                >
                  Konto erstellen
                </button>
              </div>

              <form className="onboarding-form" onSubmit={handleSubmit} noValidate>
                <label className="field">
                  <span className="field-label">E-Mail</span>
                  <input
                    ref={emailRef}
                    type="email"
                    value={email}
                    autoComplete="email"
                    inputMode="email"
                    placeholder="name@beispiel.de"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'auth-error' : undefined}
                    onChange={(event) => setEmail(event.target.value)}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Passwort</span>
                  <input
                    type="password"
                    value={password}
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    placeholder="Mindestens 6 Zeichen"
                    aria-invalid={error ? true : undefined}
                    aria-describedby={error ? 'auth-error' : undefined}
                    onChange={(event) => setPassword(event.target.value)}
                  />
                </label>
                <p className="field-hint">
                  {mode === 'signup'
                    ? 'Mindestens 6 Zeichen. Wir senden dir eventuell eine Bestätigungs-E-Mail.'
                    : 'Dein Passwort bleibt bei Supabase und wird nicht im Browser gespeichert.'}
                </p>
                {error && (
                  <p id="auth-error" className="auth-message is-error" role="alert">
                    {error}
                  </p>
                )}
                {notice && (
                  <p className="auth-message is-ok" role="status">
                    {notice}
                  </p>
                )}
                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={busy || !email.trim() || !password}
                >
                  {busy ? 'Bitte warten…' : mode === 'login' ? 'Anmelden' : 'Konto erstellen'}
                  {!busy && <ArrowRight size={17} aria-hidden="true" />}
                </button>
              </form>

              <p className="onboarding-privacy">
                <ShieldCheck size={14} aria-hidden="true" />
                Deine Noten siehst nur du. Die Verbindung ist verschlüsselt.
              </p>

              {onContinueLocal && (
                <div className="auth-local">
                  <button
                    type="button"
                    className="btn btn-ghost btn-full"
                    onClick={onContinueLocal}
                  >
                    Ohne Konto weiter
                  </button>
                  <p className="field-hint">
                    Deine Noten bleiben dann nur in diesem Browser gespeichert.
                  </p>
                </div>
              )}
        </section>
      </div>
    </main>
  );
}

export function CloudStateScreen({
  title,
  text,
  busy = false,
  role = 'status',
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
  tertiaryLabel,
  onTertiary,
}: {
  title: string;
  text: string;
  busy?: boolean;
  role?: 'status' | 'alert';
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
  tertiaryLabel?: string;
  onTertiary?: () => void;
}) {
  return (
    <main className="onboarding">
      <section
        className={`cloud-state-card ${role === 'alert' ? 'is-error' : ''}`}
        role={role}
        aria-live={role === 'alert' ? 'assertive' : 'polite'}
      >
        <span className="cloud-state-icon" aria-hidden="true">
          {role === 'alert' ? <AlertTriangle size={24} /> : <Cloud size={24} />}
        </span>
        <span className="onboarding-step">Notenkompass Cloud</span>
        <h1>{title}</h1>
        <p>{text}</p>
        {busy && (
          <div className="cloud-state-bar" aria-hidden="true">
            <span />
          </div>
        )}
        {actionLabel && onAction && (
          <button type="button" className="btn btn-primary" onClick={onAction}>
            {actionLabel}
          </button>
        )}
        {secondaryLabel && onSecondary && (
          <button type="button" className="btn btn-soft btn-sm" onClick={onSecondary}>
            {secondaryLabel}
          </button>
        )}
        {tertiaryLabel && onTertiary && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onTertiary}>
            {tertiaryLabel}
          </button>
        )}
      </section>
    </main>
  );
}
