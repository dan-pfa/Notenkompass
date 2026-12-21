import type { SupabaseClient } from '@supabase/supabase-js';
import type { AppData } from '../types';
import { createInitialData, normalizeData } from './storage';

export const GRADEBOOK_TABLE = 'gradebooks';

export type CloudSaveStatus = 'saved' | 'saving' | 'error';

export interface CloudGradebook {
  data: AppData;
  updatedAt: string;
}

/** Erkennt zwei unterschiedliche, abgeschlossene Stände in Cloud und Browser. */
export function hasCloudConflict(
  remote: AppData | null,
  local: AppData,
  pending: AppData | null = null,
): boolean {
  if (!remote || pending || !local.onboardingDone) return false;
  return JSON.stringify(remote) !== JSON.stringify(local);
}

/** Wählt den Startstand: unbestätigte lokale Änderungen vor Cloud, sonst Cloud vor lokal. */
export function resolveCloudData(
  remote: AppData | null,
  local: AppData,
  pending: AppData | null = null,
): { data: AppData; source: 'cloud' | 'local' | 'new' } {
  if (pending) return { data: pending, source: 'local' };
  if (remote) return { data: remote, source: 'cloud' };
  if (local.onboardingDone) return { data: local, source: 'local' };
  return { data: createInitialData(), source: 'new' };
}

export function friendlyAuthError(message: string): string {
  const text = message.toLowerCase();
  if (text.includes('invalid login credentials')) return 'E-Mail oder Passwort ist falsch.';
  if (text.includes('email not confirmed')) return 'Bestätige zuerst deine E-Mail-Adresse.';
  if (text.includes('already registered') || text.includes('already exists')) {
    return 'Für diese E-Mail-Adresse gibt es schon ein Konto. Melde dich an.';
  }
  if (text.includes('password')) return 'Das Passwort braucht mindestens 6 Zeichen.';
  if (text.includes('email') && (text.includes('invalid') || text.includes('validate'))) {
    return 'Bitte gib eine gültige E-Mail-Adresse ein.';
  }
  if (text.includes('rate limit') || text.includes('too many')) {
    return 'Zu viele Versuche. Warte kurz und versuche es erneut.';
  }
  if (text.includes('fetch') || text.includes('network')) {
    return 'Keine Verbindung zum Server. Prüfe deine Internetverbindung.';
  }
  if (text.includes('disabled')) return 'Die E-Mail-Anmeldung ist in Supabase nicht aktiviert.';
  return 'Das hat nicht geklappt. Versuche es bitte erneut.';
}

export function parseGradebookRow(row: unknown): CloudGradebook | null {
  if (typeof row !== 'object' || row === null) return null;
  const record = row as { data?: unknown; updated_at?: unknown };
  const normalized = normalizeData(record.data);
  if (!normalized) {
    throw new Error('Die in der Cloud gespeicherten Daten sind ungültig.');
  }
  return {
    data: normalized,
    updatedAt: typeof record.updated_at === 'string' ? record.updated_at : '',
  };
}

export async function loadGradebook(
  client: SupabaseClient,
  userId: string,
): Promise<CloudGradebook | null> {
  const { data, error } = await client
    .from(GRADEBOOK_TABLE)
    .select('data, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    console.error('Notenkompass: Laden fehlgeschlagen:', error.message);
    throw new Error(
      'Dein gespeicherter Stand konnte nicht geladen werden. Prüfe deine Verbindung und versuche es erneut.',
    );
  }
  return parseGradebookRow(data);
}

export async function saveGradebook(
  client: SupabaseClient,
  userId: string,
  data: AppData,
): Promise<string> {
  const updatedAt = new Date().toISOString();
  const { error } = await client.from(GRADEBOOK_TABLE).upsert(
    { user_id: userId, data, updated_at: updatedAt },
    { onConflict: 'user_id' },
  );
  if (error) {
    console.error('Notenkompass: Speichern fehlgeschlagen:', error.message);
    throw new Error('Speichern in der Cloud fehlgeschlagen. Prüfe deine Verbindung.');
  }
  return updatedAt;
}

export async function signInWithEmail(
  client: SupabaseClient,
  email: string,
  password: string,
): Promise<void> {
  const { error } = await client.auth.signInWithPassword({ email, password });
  if (error) throw new Error(friendlyAuthError(error.message));
}

export async function signUpWithEmail(
  client: SupabaseClient,
  email: string,
  password: string,
): Promise<{ needsEmailConfirmation: boolean }> {
  const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
  const { data, error } = await client.auth.signUp({
    email,
    password,
    options: redirectTo ? { emailRedirectTo: redirectTo } : undefined,
  });
  if (error) throw new Error(friendlyAuthError(error.message));
  return { needsEmailConfirmation: data.session === null };
}

export async function signOutCloud(client: SupabaseClient): Promise<void> {
  // Lokal abmelden funktioniert auch offline; die Sitzung im Browser verschwindet zuerst.
  const { error } = await client.auth.signOut({ scope: 'local' });
  if (!error) return;
  const { data } = await client.auth.getSession();
  if (data.session) throw new Error('Abmelden hat nicht geklappt. Versuche es erneut.');
}
