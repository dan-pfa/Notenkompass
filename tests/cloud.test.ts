import { describe, expect, test } from 'bun:test';
import type { SupabaseClient } from '@supabase/supabase-js';
import { createInitialData } from '../src/lib/storage';
import {
  friendlyAuthError,
  GRADEBOOK_TABLE,
  hasCloudConflict,
  loadGradebook,
  parseGradebookRow,
  resolveCloudData,
  saveGradebook,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
} from '../src/lib/cloud';
import { createDemoData } from './fixture';

describe('Cloud-Daten', () => {
  test('unterschiedliche Stände in Cloud und Browser lösen einen Konflikt aus', () => {
    const remote = createDemoData();
    remote.settings.profileName = 'Cloud';
    const local = createDemoData();
    local.settings.profileName = 'Browser';
    expect(hasCloudConflict(remote, local)).toBe(true);
    expect(hasCloudConflict(remote, remote)).toBe(false);
    expect(hasCloudConflict(null, local)).toBe(false);
    expect(hasCloudConflict(remote, createInitialData())).toBe(false);
    expect(hasCloudConflict(remote, local, local)).toBe(false);
  });

  test('Cloud-Stand hat Vorrang vor lokalen Daten', () => {
    const remote = createDemoData();
    remote.settings.profileName = 'Aus der Cloud';
    const local = createInitialData();
    local.onboardingDone = true;
    local.settings.profileName = 'Lokal';
    const result = resolveCloudData(remote, local);
    expect(result.source).toBe('cloud');
    expect(result.data).toBe(remote);
  });

  test('lokaler Bestand wird nur ohne Cloud-Stand übernommen', () => {
    const local = createDemoData();
    local.settings.profileName = 'Lokal';
    const result = resolveCloudData(null, local);
    expect(result.source).toBe('local');
    expect(result.data).toBe(local);
  });

  test('unbestätigte lokale Änderungen gehen vor dem Cloud-Stand', () => {
    const remote = createDemoData();
    remote.settings.profileName = 'Cloud';
    const local = createDemoData();
    const pending = createDemoData();
    pending.settings.profileName = 'Noch nicht gespeichert';
    const result = resolveCloudData(remote, local, pending);
    expect(result.source).toBe('local');
    expect(result.data).toBe(pending);
  });

  test('ohne lokalen Bestand startet ein neues Konto leer', () => {
    const local = createInitialData();
    const result = resolveCloudData(null, local);
    expect(result.source).toBe('new');
    expect(result.data.onboardingDone).toBe(false);
    expect(result.data.grades).toEqual([]);
  });

  test('ungültige Cloud-Daten werden nicht übernommen', () => {
    expect(parseGradebookRow(null)).toBeNull();
    expect(() => parseGradebookRow({ data: { foo: 1 } })).toThrow('ungültig');
  });

  test('loadGradebook liest nur den Datensatz des angemeldeten Kontos', async () => {
    const demo = createDemoData();
    const calls: unknown[] = [];
    const client = {
      from(table: string) {
        calls.push(['from', table]);
        return {
          select(columns: string) {
            calls.push(['select', columns]);
            return {
              eq(column: string, value: string) {
                calls.push(['eq', column, value]);
                return {
                  maybeSingle: async () => ({
                    data: { data: demo, updated_at: '2026-12-19T10:00:00.000Z' },
                    error: null,
                  }),
                };
              },
            };
          },
        };
      },
    } as unknown as SupabaseClient;

    const loaded = await loadGradebook(client, 'user-1');
    expect(loaded?.data.settings.profileName).toBe('Lena Hartmann');
    expect(loaded?.updatedAt).toBe('2026-12-19T10:00:00.000Z');
    expect(calls).toEqual([
      ['from', GRADEBOOK_TABLE],
      ['select', 'data, updated_at'],
      ['eq', 'user_id', 'user-1'],
    ]);
  });

  test('saveGradebook legt genau einen Datensatz pro Konto an', async () => {
    const demo = createDemoData();
    const upserts: unknown[] = [];
    const client = {
      from(table: string) {
        return {
          upsert: async (row: unknown, options: unknown) => {
            upserts.push([table, row, options]);
            return { error: null };
          },
        };
      },
    } as unknown as SupabaseClient;

    const updatedAt = await saveGradebook(client, 'user-1', demo);
    expect(typeof updatedAt).toBe('string');
    expect(upserts).toHaveLength(1);
    const [table, row, options] = upserts[0] as [
      string,
      { user_id: string; data: typeof demo; updated_at: string },
      { onConflict: string },
    ];
    expect(table).toBe(GRADEBOOK_TABLE);
    expect(row.user_id).toBe('user-1');
    expect(row.data).toBe(demo);
    expect(row.updated_at).toBe(updatedAt);
    expect(options).toEqual({ onConflict: 'user_id' });
  });

  test('Anmeldefehler werden verständlich auf Deutsch genannt', async () => {
    expect(friendlyAuthError('Invalid login credentials')).toBe('E-Mail oder Passwort ist falsch.');
    expect(friendlyAuthError('Email not confirmed')).toBe(
      'Bestätige zuerst deine E-Mail-Adresse.',
    );
    expect(friendlyAuthError('User already registered')).toContain('schon ein Konto');
    expect(friendlyAuthError('Failed to fetch')).toContain('Internetverbindung');

    const client = {
      auth: {
        signInWithPassword: async () => ({
          data: { user: null, session: null },
          error: { message: 'Invalid login credentials' },
        }),
      },
    } as unknown as SupabaseClient;
    await expect(signInWithEmail(client, 'name@beispiel.de', 'secret1')).rejects.toThrow(
      'E-Mail oder Passwort ist falsch.',
    );
  });

  test('Registrierung meldet eine nötige E-Mail-Bestätigung', async () => {
    const payloads: unknown[] = [];
    const client = {
      auth: {
        signUp: async (payload: unknown) => {
          payloads.push(payload);
          return { data: { session: null, user: { id: 'user-1' } }, error: null };
        },
      },
    } as unknown as SupabaseClient;

    const result = await signUpWithEmail(client, 'name@beispiel.de', 'secret1');
    expect(result.needsEmailConfirmation).toBe(true);
    expect(payloads).toHaveLength(1);
    expect((payloads[0] as { email: string }).email).toBe('name@beispiel.de');
  });

  test('Abmelden entfernt die lokale Sitzung auch ohne Serververbindung', async () => {
    const scopes: unknown[] = [];
    const client = {
      auth: {
        signOut: async (options: unknown) => {
          scopes.push(options);
          return { error: { message: 'Failed to fetch' } };
        },
        getSession: async () => ({ data: { session: null }, error: null }),
      },
    } as unknown as SupabaseClient;

    await signOutCloud(client);
    expect(scopes).toEqual([{ scope: 'local' }]);
  });

  test('Abmelden meldet einen Fehler, wenn die Sitzung bleibt', async () => {
    const client = {
      auth: {
        signOut: async () => ({ error: { message: 'Failed to fetch' } }),
        getSession: async () => ({ data: { session: { access_token: 'x' } }, error: null }),
      },
    } as unknown as SupabaseClient;

    await expect(signOutCloud(client)).rejects.toThrow('Abmelden hat nicht geklappt');
  });
});
