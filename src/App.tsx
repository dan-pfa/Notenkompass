import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  EXAM_ROLES,
  HALF_YEARS,
  type AppData,
  type ExamRole,
  type GradeGroup,
  type GradeEntry,
  type HalfYear,
  type PageId,
  type Settings as SettingsType,
  type Subject,
  type WeightMode,
} from './types';
import { APP_NAME, APP_SLUG } from './lib/brand';
import {
  buildAbiPlan,
  buildForecast,
  courseKey,
  getExamRoleForSubject,
  getGroupRemovalBlockReason,
  isKeyLocked,
} from './lib/abi';
import { EXAM_GROUP_ID } from './lib/grades';
import {
  clearPendingData,
  clearStoredData,
  createInitialData,
  loadData,
  loadPendingData,
  markPendingData,
  normalizeData,
  saveData,
} from './lib/storage';
import {
  hasCloudConflict,
  loadGradebook,
  resolveCloudData,
  saveGradebook,
  signInWithEmail,
  signOutCloud,
  signUpWithEmail,
  type CloudSaveStatus,
} from './lib/cloud';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import { AuthScreen, CloudStateScreen } from './components/AuthScreen';
import { Onboarding } from './components/Onboarding';
import { Sidebar } from './components/Sidebar';
import { Topbar } from './components/Topbar';
import { ConfirmDialog, Toast } from './components/ui';
import { CelebrationBurst, ClickFX, PointerFX, ScrollProgress } from './components/motion';
import { GradeEntryModal, type GradeDraft } from './components/GradeEntryModal';
import { SubjectModal, type SubjectDraft } from './components/SubjectModal';
import { SubjectDrawer } from './components/SubjectDrawer';
import { Dashboard } from './pages/Dashboard';
import { Subjects } from './pages/Subjects';
import { Abi } from './pages/Abi';
import { Tools } from './pages/Tools';
import { SettingsPage } from './pages/Settings';

const PAGES: PageId[] = ['uebersicht', 'faecher', 'abitur', 'werkzeuge', 'einstellungen'];

function pageFromHash(): PageId {
  const hash = window.location.hash.replace(/^#\/?/, '');
  return (PAGES as string[]).includes(hash) ? (hash as PageId) : 'uebersicht';
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
}

interface EntryModalState {
  key: number;
  entryId?: string;
  initial?: { subjectId?: string; halfYear?: HalfYear };
}

interface SubjectModalState {
  key: number;
  subjectId?: string;
}

interface ConfirmState {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
}

export default function App() {
  const [data, setData] = useState<AppData>(loadData);
  const [page, setPage] = useState<PageId>(pageFromHash);
  const [resolvedTheme, setResolvedTheme] = useState<'light' | 'dark'>('light');
  const previousResolvedTheme = useRef<'light' | 'dark' | null>(null);
  const [entryModal, setEntryModal] = useState<EntryModalState | null>(null);
  const [subjectModal, setSubjectModal] = useState<SubjectModalState | null>(null);
  const [drawerId, setDrawerId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmState | null>(null);
  const [toast, setToast] = useState<{
    id: number;
    text: string;
    tone?: 'success' | 'warn';
  } | null>(null);
  const toastCounter = useRef(0);
  const [celebration, setCelebration] = useState(0);
  const [session, setSession] = useState<Session | null>(null);
  const [authChecked, setAuthChecked] = useState(!isSupabaseConfigured);
  const [cloudStatus, setCloudStatus] = useState<
    'idle' | 'loading' | 'ready' | 'error' | 'conflict'
  >('idle');
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [cloudConflict, setCloudConflict] = useState<{
    remote: AppData;
    local: AppData;
  } | null>(null);
  const [conflictBusy, setConflictBusy] = useState(false);
  const [hydratedUserId, setHydratedUserId] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [saveStatus, setSaveStatus] = useState<CloudSaveStatus>('saved');
  const [localSaveFailed, setLocalSaveFailed] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [showAuth, setShowAuth] = useState(false);
  const sessionUserIdRef = useRef<string | null>(null);
  const hydratedUserIdRef = useRef<string | null>(null);
  const lastSavedRef = useRef('');
  const latestDataRef = useRef(data);
  latestDataRef.current = data;
  const saveTimerRef = useRef<number | null>(null);
  const saveQueueRef = useRef<{ userId: string; data: AppData; serialized: string } | null>(null);
  const saveRunningRef = useRef(false);
  const refreshRunningRef = useRef(false);
  const conflictResolvingRef = useRef(false);

  const notify = useCallback((text: string, tone: 'success' | 'warn' = 'success') => {
    toastCounter.current += 1;
    setToast({ id: toastCounter.current, text, tone });
  }, []);

  const resetSignedOutState = useCallback(() => {
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveQueueRef.current = null;
    hydratedUserIdRef.current = null;
    lastSavedRef.current = '';
    setHydratedUserId(null);
    setSaveStatus('saved');
    clearStoredData();
    setData((prev) => (prev.onboardingDone || prev.grades.length > 0 ? createInitialData() : prev));
    setEntryModal(null);
    setSubjectModal(null);
    setDrawerId(null);
    setConfirm(null);
    setToast(null);
    setShowAuth(false);
    setLocalSaveFailed(false);
    setCelebration(0);
  }, []);

  const leaveCloudSession = useCallback(async (): Promise<boolean> => {
    if (!supabase) return false;
    try {
      await signOutCloud(supabase);
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Abmelden hat nicht geklappt.', 'warn');
      return false;
    }
    sessionUserIdRef.current = null;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveQueueRef.current = null;
    hydratedUserIdRef.current = null;
    lastSavedRef.current = '';
    setHydratedUserId(null);
    setSaveStatus('saved');
    setCloudStatus('idle');
    setCloudError(null);
    setCloudConflict(null);
    setConflictBusy(false);
    setSession(null);
    setAuthChecked(true);
    // Beim Verlassen des Kontos bleibt der lokale Stand im Browser erhalten.
    setData(loadData());
    return true;
  }, [notify]);

  const completeCloudHydration = useCallback((targetUserId: string, loadedData: AppData) => {
    saveData(loadedData);
    clearPendingData();
    lastSavedRef.current = JSON.stringify(loadedData);
    hydratedUserIdRef.current = targetUserId;
    setHydratedUserId(targetUserId);
    setData(loadedData);
    setSaveStatus('saved');
    setCloudError(null);
    setCloudConflict(null);
    setConflictBusy(false);
    setCloudStatus('ready');
  }, []);

  const resolveCloudConflict = useCallback(
    async (choice: 'cloud' | 'local') => {
      if (!supabase || !session || !cloudConflict || conflictResolvingRef.current) return;
      const targetUserId = session.user.id;
      const chosen = choice === 'cloud' ? cloudConflict.remote : cloudConflict.local;
      conflictResolvingRef.current = true;
      setConflictBusy(true);
      try {
        if (choice === 'local') {
          await saveGradebook(supabase, targetUserId, chosen);
        }
        if (sessionUserIdRef.current !== targetUserId) return;
        completeCloudHydration(targetUserId, chosen);
      } catch (error) {
        if (sessionUserIdRef.current !== targetUserId) return;
        setCloudConflict(null);
        setCloudError(
          error instanceof Error
            ? error.message
            : 'Speichern in der Cloud fehlgeschlagen. Prüfe deine Verbindung.',
        );
        setCloudStatus('error');
      } finally {
        conflictResolvingRef.current = false;
        setConflictBusy(false);
      }
    },
    [cloudConflict, completeCloudHydration, session],
  );

  const runSaveLoop = useCallback(async () => {
    if (saveRunningRef.current || !supabase) return;
    saveRunningRef.current = true;
    let failed = false;
    try {
      while (saveQueueRef.current) {
        const job = saveQueueRef.current;
        saveQueueRef.current = null;
        if (hydratedUserIdRef.current !== job.userId) break;
        try {
          await saveGradebook(supabase, job.userId, job.data);
          if (hydratedUserIdRef.current === job.userId) {
            lastSavedRef.current = job.serialized;
            if (JSON.stringify(latestDataRef.current) === job.serialized) {
              clearPendingData();
            }
          }
        } catch (error) {
          failed = true;
          saveQueueRef.current = null;
          if (hydratedUserIdRef.current === job.userId) {
            setSaveStatus('error');
            notify(
              error instanceof Error
                ? error.message
                : 'Speichern in der Cloud fehlgeschlagen. Prüfe deine Verbindung.',
              'warn',
            );
          }
          break;
        }
      }
    } finally {
      saveRunningRef.current = false;
    }
    if (
      !failed &&
      hydratedUserIdRef.current &&
      JSON.stringify(latestDataRef.current) === lastSavedRef.current
    ) {
      clearPendingData();
      setSaveStatus('saved');
    }
  }, [notify]);

  const retrySave = useCallback(() => {
    const currentUserId = hydratedUserIdRef.current;
    if (!supabase || !currentUserId) return;
    const currentData = latestDataRef.current;
    const serialized = JSON.stringify(currentData);
    if (serialized === lastSavedRef.current) {
      clearPendingData();
      setSaveStatus('saved');
      return;
    }
    markPendingData();
    saveQueueRef.current = { userId: currentUserId, data: currentData, serialized };
    setSaveStatus('saving');
    void runSaveLoop();
  }, [runSaveLoop]);

  const flushPendingSave = useCallback(async (): Promise<boolean> => {
    if (!supabase) return true;
    const currentUserId = hydratedUserIdRef.current;
    if (!currentUserId) return true;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    const started = Date.now();
    while (saveRunningRef.current && Date.now() - started < 4000) {
      await new Promise((resolve) => window.setTimeout(resolve, 40));
    }
    saveQueueRef.current = null;
    const currentData = latestDataRef.current;
    const serialized = JSON.stringify(currentData);
    if (serialized === lastSavedRef.current) {
      clearPendingData();
      return true;
    }
    setSaveStatus('saving');
    try {
      await saveGradebook(supabase, currentUserId, currentData);
      if (hydratedUserIdRef.current === currentUserId) {
        lastSavedRef.current = serialized;
        clearPendingData();
        setSaveStatus('saved');
      }
      return true;
    } catch {
      if (hydratedUserIdRef.current === currentUserId) setSaveStatus('error');
      return false;
    }
  }, []);

  const handleSignOut = async () => {
    if (!supabase) return;
    setSigningOut(true);
    try {
      const saved = await flushPendingSave();
      if (!saved) {
        notify(
          'Deine letzten Änderungen konnten nicht gespeichert werden. Abmelden ist erst möglich, wenn sie gespeichert sind.',
          'warn',
        );
        return;
      }
      await signOutCloud(supabase);
      sessionUserIdRef.current = null;
      resetSignedOutState();
      setSession(null);
      setAuthChecked(true);
      setCloudStatus('idle');
      setCloudError(null);
      if (window.location.hash !== '#/uebersicht') {
        window.history.replaceState(null, '', '#/uebersicht');
      }
      setPage('uebersicht');
    } catch (error) {
      notify(error instanceof Error ? error.message : 'Abmelden hat nicht geklappt.', 'warn');
    } finally {
      setSigningOut(false);
    }
  };

  const refreshFromCloud = useCallback(async () => {
    if (!supabase || refreshRunningRef.current) return;
    const currentUserId = hydratedUserIdRef.current;
    if (!currentUserId || saveRunningRef.current) return;
    if (JSON.stringify(latestDataRef.current) !== lastSavedRef.current) return;
    refreshRunningRef.current = true;
    try {
      const remote = await loadGradebook(supabase, currentUserId);
      if (!remote || hydratedUserIdRef.current !== currentUserId) return;
      if (JSON.stringify(latestDataRef.current) !== lastSavedRef.current) return;
      const serialized = JSON.stringify(remote.data);
      if (serialized === lastSavedRef.current) return;
      lastSavedRef.current = serialized;
      saveData(remote.data);
      setData(remote.data);
      notify('Stand von deinem Konto aktualisiert.');
    } catch {
      // Ein stiller Abgleich im Hintergrund darf die Bedienung nicht stören.
    } finally {
      refreshRunningRef.current = false;
    }
  }, [notify]);

  useEffect(() => {
    window.addEventListener('online', retrySave);
    return () => window.removeEventListener('online', retrySave);
  }, [retrySave]);

  useEffect(() => {
    if (!hydratedUserId) return;
    const handleFocus = () => {
      void refreshFromCloud();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshFromCloud();
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [hydratedUserId, refreshFromCloud]);

  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (!hydratedUserIdRef.current) return;
      if (JSON.stringify(latestDataRef.current) !== lastSavedRef.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  const applySession = useCallback(
    (next: Session | null) => {
      const previousId = sessionUserIdRef.current;
      const nextId = next?.user.id ?? null;
      sessionUserIdRef.current = nextId;
      if (previousId && !nextId) {
        // Automatischer Sitzungsverlust: lokalen Stand und offene Änderungen behalten.
        if (saveTimerRef.current !== null) {
          window.clearTimeout(saveTimerRef.current);
          saveTimerRef.current = null;
        }
        saveQueueRef.current = null;
        hydratedUserIdRef.current = null;
        lastSavedRef.current = '';
        setHydratedUserId(null);
        setSaveStatus('saved');
        setCloudStatus('idle');
        setCloudError(null);
        setCloudConflict(null);
        setConflictBusy(false);
      }
      setSession(next);
      setAuthChecked(true);
    },
    [],
  );

  useEffect(() => {
    if (!supabase) return;
    let active = true;
    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      applySession(nextSession);
    });
    void supabase.auth
      .getSession()
      .then(({ data: result }) => {
        if (active) applySession(result.session);
      })
      .catch(() => {
        if (active) {
          setAuthChecked(true);
          setSession(null);
        }
      });
    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [applySession]);

  const userId = session?.user.id ?? null;
  const localMode = authChecked && !session;

  useEffect(() => {
    if (session) setShowAuth(false);
  }, [session]);

  useEffect(() => {
    if (!supabase || !userId) {
      setCloudStatus('idle');
      return;
    }
    let cancelled = false;
    hydratedUserIdRef.current = null;
    setHydratedUserId(null);
    setCloudStatus('loading');
    setCloudError(null);
    setCloudConflict(null);
    setConflictBusy(false);
    conflictResolvingRef.current = false;
    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
    }
    saveQueueRef.current = null;
    void (async () => {
      try {
        const remote = await loadGradebook(supabase, userId);
        if (cancelled) return;
        const local = loadData();
        const pending = loadPendingData();
        if (hasCloudConflict(remote?.data ?? null, local, pending)) {
          setCloudConflict({ remote: remote!.data, local: pending ?? local });
          setCloudStatus('conflict');
          return;
        }
        const resolved = resolveCloudData(remote?.data ?? null, local, pending);
        const loadedData = resolved.data;
        if (resolved.source === 'local') {
          await saveGradebook(supabase, userId, loadedData);
          if (cancelled) return;
        }
        completeCloudHydration(userId, loadedData);
      } catch (error) {
        if (cancelled) return;
        setCloudError(
          error instanceof Error
            ? error.message
            : 'Dein gespeicherter Stand konnte nicht geladen werden.',
        );
        setCloudStatus('error');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, reloadKey, completeCloudHydration]);

  useEffect(() => {
    if (!supabase || !userId || hydratedUserIdRef.current !== userId) return;
    const serialized = JSON.stringify(data);
    saveData(data);
    if (serialized === lastSavedRef.current) {
      clearPendingData();
      setSaveStatus((prev) => (prev === 'error' ? 'saved' : prev));
      return;
    }
    markPendingData();
    saveQueueRef.current = { userId, data, serialized };
    setSaveStatus('saving');
    if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void runSaveLoop();
    }, 600);
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
    };
  }, [data, userId, runSaveLoop]);

  useEffect(() => {
    // Ohne Anmeldung bleibt die Speicherung im Browser aktiv.
    if (!localMode) {
      setLocalSaveFailed(false);
      return;
    }
    setLocalSaveFailed(!saveData(data));
  }, [data, localMode]);

  const retryLocalSave = useCallback(() => {
    const saved = saveData(latestDataRef.current);
    setLocalSaveFailed(!saved);
    notify(
      saved
        ? 'Im Browser gespeichert.'
        : 'Speichern im Browser nicht möglich. Prüfe den Speicherplatz.',
      saved ? 'success' : 'warn',
    );
  }, [notify]);

  useEffect(() => {
    // Beim Start sowie nach Namensabfrage/Zurücksetzen oben beginnen.
    window.scrollTo({ top: 0 });
  }, [data.onboardingDone]);

  useEffect(() => {
    const handleHash = () => {
      setPage(pageFromHash());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    let pulseTimer: number | null = null;
    const apply = () => {
      const resolved =
        data.settings.theme === 'system' ? (media.matches ? 'dark' : 'light') : data.settings.theme;
      const previous = previousResolvedTheme.current;
      previousResolvedTheme.current = resolved;
      setResolvedTheme(resolved);
      document.documentElement.dataset.theme = resolved;
      if (
        previous !== null &&
        previous !== resolved &&
        !window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ) {
        const body = document.body;
        body.classList.remove('theme-pulse');
        void body.offsetWidth;
        body.classList.add('theme-pulse');
        if (pulseTimer !== null) window.clearTimeout(pulseTimer);
        pulseTimer = window.setTimeout(() => body.classList.remove('theme-pulse'), 760);
      }
    };
    apply();
    media.addEventListener('change', apply);
    return () => {
      media.removeEventListener('change', apply);
      if (pulseTimer !== null) window.clearTimeout(pulseTimer);
      document.body.classList.remove('theme-pulse');
    };
  }, [data.settings.theme]);

  const navigate = useCallback((next: PageId) => {
    if (pageFromHash() === next) {
      setPage(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      window.location.hash = `#/${next}`;
    }
  }, []);

  const plan = useMemo(() => buildAbiPlan(data), [data]);
  const forecast = useMemo(() => buildForecast(data), [data]);

  const handleHalfYearChange = (halfYear: HalfYear) => {
    setData((prev) =>
      prev.activeHalfYear === halfYear ? prev : { ...prev, activeHalfYear: halfYear },
    );
  };

  const openAddGrade = (subjectId?: string, halfYear?: HalfYear) => {
    if (data.subjects.length === 0) {
      setSubjectModal({ key: Date.now() });
      notify('Lege zuerst ein Fach an.', 'warn');
      return;
    }
    setEntryModal({ key: Date.now(), initial: { subjectId, halfYear } });
  };

  const handleSaveGrade = (draft: GradeDraft, entryId?: string) => {
    setData((prev) => {
      let grades: GradeEntry[];
      if (entryId) {
        grades = prev.grades.map((grade) =>
          grade.id === entryId ? { ...grade, ...draft } : grade,
        );
      } else {
        grades = [...prev.grades, { id: makeId('e'), ...draft, createdAt: Date.now() }];
      }
      return {
        ...prev,
        grades,
        manualSelection: null,
        activeHalfYear: draft.halfYear,
      };
    });
    setEntryModal(null);
    setCelebration((count) => count + 1);
    notify(entryId ? 'Note aktualisiert.' : 'Note gespeichert.');
  };

  const requestDeleteEntry = (entryId: string) => {
    setConfirm({
      title: 'Note löschen?',
      text: 'Diese Note wird dauerhaft aus dem Fach entfernt.',
      confirmLabel: 'Note löschen',
      danger: true,
      onConfirm: () => {
        setData((prev) => ({
          ...prev,
          grades: prev.grades.filter((grade) => grade.id !== entryId),
          manualSelection: null,
        }));
        setEntryModal(null);
        notify('Note gelöscht.');
      },
    });
  };

  const handleSaveSubject = (draft: SubjectDraft, subjectId?: string) => {
    setData((prev) => {
      if (subjectId) {
        return {
          ...prev,
          manualSelection: null,
          subjects: prev.subjects.map((subject) =>
            subject.id === subjectId ? { ...subject, ...draft } : subject,
          ),
        };
      }
      const newSubject: Subject = { id: makeId('s'), ...draft, createdAt: Date.now() };
      return {
        ...prev,
        manualSelection: null,
        subjects: [...prev.subjects, newSubject],
      };
    });
    setSubjectModal(null);
    notify(subjectId ? 'Fach aktualisiert.' : 'Fach hinzugefügt.');
  };

  const requestDeleteSubject = (subjectId: string) => {
    const subject = data.subjects.find((item) => item.id === subjectId);
    if (!subject) return;
    setConfirm({
      title: 'Fach löschen?',
      text: `„${subject.name}“ und alle zugehörigen Noten werden entfernt.`,
      confirmLabel: 'Fach löschen',
      danger: true,
      onConfirm: () => {
        setData((prev) => {
          const exams = { ...prev.exams };
          for (const role of EXAM_ROLES) {
            if (exams[role].subjectId === subjectId) {
              exams[role] = { subjectId: null, points: null };
            }
          }
          return {
            ...prev,
            subjects: prev.subjects.filter((item) => item.id !== subjectId),
            grades: prev.grades.filter((grade) => grade.subjectId !== subjectId),
            exams,
            manualSelection: null,
          };
        });
        setSubjectModal(null);
        setDrawerId(null);
        notify('Fach gelöscht.');
      },
    });
  };

  const handleExamSubjectChange = (role: ExamRole, subjectId: string | null) => {
    setData((prev) => {
      const exams = { ...prev.exams };
      if (subjectId) {
        for (const other of EXAM_ROLES) {
          if (other !== role && exams[other].subjectId === subjectId) {
            exams[other] = { subjectId: null, points: null };
          }
        }
      }
      exams[role] = subjectId
        ? { subjectId, points: prev.exams[role].points }
        : { subjectId: null, points: null };
      return { ...prev, exams, manualSelection: null };
    });
  };

  const handleExamPointsChange = (role: ExamRole, points: number | null) => {
    setData((prev) => ({
      ...prev,
      exams: { ...prev.exams, [role]: { ...prev.exams[role], points } },
    }));
  };

  const handleWeightModeChange = (mode: WeightMode) => {
    setData((prev) => ({ ...prev, weightMode: mode }));
  };

  const handleToggleCourse = (key: string) => {
    const result = plan.available.get(key);
    if (!result) return;
    const subject = data.subjects.find((item) => item.id === result.subjectId);
    if (!subject) return;
    if (isKeyLocked(data, subject.id)) {
      const role = getExamRoleForSubject(data, subject.id);
      notify(
        role
          ? `${subject.name} ist Prüfungsfach und bleibt mit allen vier Halbjahren eingebracht.`
          : `${subject.name} ist Pflichtfach: alle vier Halbjahre bleiben eingebracht.`,
        'warn',
      );
      return;
    }
    const included = plan.includedKeys;
    if (included.has(key)) {
      const groupBlock = getGroupRemovalBlockReason(data, included, key);
      if (groupBlock) {
        notify(groupBlock, 'warn');
        return;
      }
      const selectedForSubject = HALF_YEARS.filter((halfYear) =>
        included.has(courseKey(subject.id, halfYear)),
      ).length;
      if (subject.requiredCount === 2 && selectedForSubject <= 2) {
        notify(`Aus ${subject.name} müssen mindestens zwei Halbjahre eingebracht werden.`, 'warn');
        return;
      }
      const next = [...included].filter((item) => item !== key);
      setData((prev) => ({ ...prev, manualSelection: next }));
    } else {
      if (included.size >= 40) {
        notify('Maximal 40 Ergebnisse. Entferne zuerst ein anderes Ergebnis.', 'warn');
        return;
      }
      setData((prev) => ({ ...prev, manualSelection: [...included, key] }));
    }
  };

  const handleAutoSelection = () => {
    setData((prev) => ({ ...prev, manualSelection: null }));
    notify('Automatische Auswahl wiederhergestellt.');
  };

  const updateSettings = (patch: Partial<SettingsType>) => {
    setData((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  };

  const handleUpdateGroup = (
    id: string,
    patch: Partial<Pick<GradeGroup, 'name' | 'weight'>>,
  ) => {
    // Die Klausur-Gruppe ist fest an die 40-%-Regel (Sport 20 %) gebunden.
    if (id === EXAM_GROUP_ID && patch.weight !== undefined) return;
    setData((prev) => ({
      ...prev,
      groups: prev.groups.map((group) => (group.id === id ? { ...group, ...patch } : group)),
      manualSelection: patch.weight !== undefined ? null : prev.manualSelection,
    }));
  };

  const handleAddGroup = () => {
    setData((prev) => ({
      ...prev,
      groups: [...prev.groups, { id: makeId('g'), name: 'Neue Gruppe', weight: 1 }],
    }));
  };

  const requestDeleteGroup = (id: string) => {
    const group = data.groups.find((item) => item.id === id);
    if (!group) return;
    if (id === EXAM_GROUP_ID) {
      notify('Die Klausur-Gruppe bleibt erhalten: Klausuren zählen fest 40 % (Sport 20 %).', 'warn');
      return;
    }
    if (data.groups.length <= 1) {
      notify('Mindestens eine Notengruppe bleibt.', 'warn');
      return;
    }
    const fallback = data.groups.find((item) => item.id !== id);
    if (!fallback) return;
    const usage = data.grades.filter((grade) => grade.groupId === id).length;
    setConfirm({
      title: 'Notengruppe löschen?',
      text:
        usage > 0
          ? `„${group.name || 'Gruppe'}“ wird gelöscht. ${usage} ${
              usage === 1 ? 'Note wird' : 'Noten werden'
            } in „${fallback.name}“ verschoben.`
          : `„${group.name || 'Gruppe'}“ wird gelöscht.`,
      confirmLabel: 'Gruppe löschen',
      danger: true,
      onConfirm: () => {
        setData((prev) => {
          const remaining = prev.groups.filter((item) => item.id !== id);
          const target = remaining[0];
          return {
            ...prev,
            groups: remaining,
            grades: prev.grades.map((grade) =>
              grade.groupId === id ? { ...grade, groupId: target.id } : grade,
            ),
            manualSelection: null,
          };
        });
        notify('Notengruppe gelöscht.');
      },
    });
  };

  const handleExport = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${APP_SLUG}-backup-${stamp}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    notify('Backup exportiert.');
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const normalized = normalizeData(JSON.parse(text) as unknown);
      if (!normalized) {
        notify(`Import fehlgeschlagen: Die Datei ist kein gültiges ${APP_NAME}-Backup.`, 'warn');
        return;
      }
      setData(normalized);
      setDrawerId(null);
      notify('Backup importiert.');
    } catch {
      notify('Import fehlgeschlagen: Die Datei konnte nicht gelesen werden.', 'warn');
    }
  };

  const requestClearAll = () => {
    setConfirm({
      title: 'Alle Daten löschen?',
      text: session
        ? 'Name, Noten, Prüfungen und Einstellungen werden dauerhaft gelöscht – auch in deinem Konto. Die Standardfächer bleiben ohne Noten erhalten.'
        : 'Name, Noten, Prüfungen und Einstellungen werden dauerhaft aus diesem Browser gelöscht. Die Standardfächer bleiben ohne Noten erhalten.',
      confirmLabel: 'Alles löschen',
      danger: true,
      onConfirm: () => {
        setData(createInitialData());
        setDrawerId(null);
        setEntryModal(null);
        setSubjectModal(null);
        notify('Alle Daten gelöscht.');
      },
    });
  };

  const cloudClient = supabase;
  if (!authChecked) {
    return (
      <CloudStateScreen
        title="App wird geladen…"
        text="Wir prüfen, ob du angemeldet bist."
        busy
      />
    );
  }
  if (session && cloudClient) {
    if (cloudStatus === 'conflict' && cloudConflict) {
      return (
        <CloudStateScreen
          title="Zwei Stände vorhanden"
          text="In deinem Konto und in diesem Browser gibt es unterschiedliche Daten. Wähle, welcher Stand gelten soll. Dein Browser-Stand bleibt erhalten, bis du dich entscheidest."
          busy={conflictBusy}
          actionLabel="Browser-Stand ins Konto übernehmen"
          onAction={() => {
            void resolveCloudConflict('local');
          }}
          secondaryLabel="Cloud-Stand laden"
          onSecondary={() => {
            void resolveCloudConflict('cloud');
          }}
          tertiaryLabel="Lokal weiter"
          onTertiary={() => {
            void leaveCloudSession();
          }}
        />
      );
    }
    if (cloudStatus === 'error') {
      return (
        <CloudStateScreen
          role="alert"
          title="Laden fehlgeschlagen"
          text={cloudError ?? 'Dein gespeicherter Stand konnte nicht geladen werden.'}
          actionLabel="Erneut versuchen"
          onAction={() => setReloadKey((key) => key + 1)}
          secondaryLabel="Lokal weiter"
          onSecondary={() => {
            void leaveCloudSession();
          }}
        />
      );
    }
    if (cloudStatus !== 'ready' || hydratedUserId !== session.user.id) {
      return (
        <CloudStateScreen
          title="Noten werden geladen…"
          text="Wir holen deinen Stand aus deinem Konto."
          busy
        />
      );
    }
  }
  if (showAuth && cloudClient) {
    return (
      <AuthScreen
        onSignIn={async (email, password) => {
          await signInWithEmail(cloudClient, email, password);
          setShowAuth(false);
        }}
        onSignUp={(email, password) => signUpWithEmail(cloudClient, email, password)}
        onContinueLocal={() => setShowAuth(false)}
      />
    );
  }

  if (!data.onboardingDone) {
    return (
      <>
        <Onboarding
          onComplete={(name) => {
            setData((prev) => ({
              ...prev,
              onboardingDone: true,
              settings: { ...prev.settings, profileName: name },
            }));
            if (window.location.hash !== '#/uebersicht') {
              window.history.replaceState(null, '', '#/uebersicht');
            }
            setPage('uebersicht');
            window.scrollTo({ top: 0 });
            setCelebration((count) => count + 1);
          }}
          onOpenAuth={
            isSupabaseConfigured && !session ? () => setShowAuth(true) : undefined
          }
        />
        {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
      </>
    );
  }

  return (
    <div className="app-shell">
      <PointerFX />
      <ClickFX />
      <ScrollProgress />
      <Sidebar data={data} page={page} signedIn={Boolean(session)} onNavigate={navigate} />
      <div className="app-main">
        <Topbar
          page={page}
          activeHalfYear={data.activeHalfYear}
          resolvedTheme={resolvedTheme}
          onHalfYearChange={handleHalfYearChange}
          onAddGrade={() => openAddGrade()}
          onThemeChange={(theme) => updateSettings({ theme })}
        />
        <main className="page-wrap" id="main-content">
          {page === 'uebersicht' && (
            <Dashboard
              data={data}
              plan={plan}
              forecast={forecast}
              onAddGrade={(preset) => openAddGrade(preset?.subjectId, preset?.halfYear)}
              onAddSubject={() => setSubjectModal({ key: Date.now() })}
              onOpenSubject={setDrawerId}
              onNavigate={navigate}
              onPrint={() => window.print()}
            />
          )}
          {page === 'faecher' && (
            <Subjects
              data={data}
              onAddSubject={() => setSubjectModal({ key: Date.now() })}
              onOpenSubject={setDrawerId}
              onAddGrade={(subjectId, halfYear) => openAddGrade(subjectId, halfYear)}
            />
          )}
          {page === 'abitur' && (
            <Abi
              data={data}
              plan={plan}
              forecast={forecast}
              onExamSubjectChange={handleExamSubjectChange}
              onExamPointsChange={handleExamPointsChange}
              onWeightModeChange={handleWeightModeChange}
              onToggleCourse={handleToggleCourse}
              onAutoSelection={handleAutoSelection}
              onGoalGradeChange={(goalGrade) => updateSettings({ goalGrade })}
              onAddSubject={() => setSubjectModal({ key: Date.now() })}
            />
          )}
          {page === 'werkzeuge' && <Tools />}
          {page === 'einstellungen' && (
            <SettingsPage
              data={data}
              signedIn={Boolean(session)}
              cloudConfigured={isSupabaseConfigured}
              accountEmail={session?.user.email ?? ''}
              saveStatus={saveStatus}
              localSaveFailed={localSaveFailed}
              signingOut={signingOut}
              onRetrySave={retrySave}
              onRetryLocalSave={retryLocalSave}
              onSignOut={() => {
                void handleSignOut();
              }}
              onOpenAuth={() => setShowAuth(true)}
              onUpdateSettings={updateSettings}
              onUpdateGroup={handleUpdateGroup}
              onAddGroup={handleAddGroup}
              onDeleteGroup={requestDeleteGroup}
              onExport={handleExport}
              onImport={(file) => {
                void handleImport(file);
              }}
              onClearAll={requestClearAll}
            />
          )}
        </main>
      </div>

      {drawerId && (
        <SubjectDrawer
          data={data}
          subjectId={drawerId}
          onClose={() => setDrawerId(null)}
          onHalfYearChange={handleHalfYearChange}
          onAddGrade={(subjectId, halfYear) => openAddGrade(subjectId, halfYear)}
          onEditEntry={(entryId) => setEntryModal({ key: Date.now(), entryId })}
          onEditSubject={(subjectId) => setSubjectModal({ key: Date.now(), subjectId })}
          onDeleteSubject={requestDeleteSubject}
        />
      )}

      {entryModal && (
        <GradeEntryModal
          key={entryModal.key}
          data={data}
          entryId={entryModal.entryId}
          initial={entryModal.initial}
          onClose={() => setEntryModal(null)}
          onSave={handleSaveGrade}
          onDeleteRequest={requestDeleteEntry}
        />
      )}

      {subjectModal && (
        <SubjectModal
          key={subjectModal.key}
          data={data}
          initial={subjectModal.subjectId ? { subjectId: subjectModal.subjectId } : undefined}
          onClose={() => setSubjectModal(null)}
          onSave={handleSaveSubject}
          onDeleteRequest={requestDeleteSubject}
        />
      )}

      {confirm && (
        <ConfirmDialog
          title={confirm.title}
          text={confirm.text}
          confirmLabel={confirm.confirmLabel}
          danger={confirm.danger}
          onCancel={() => setConfirm(null)}
          onConfirm={() => {
            const action = confirm.onConfirm;
            setConfirm(null);
            action();
          }}
        />
      )}

      <CelebrationBurst trigger={celebration} />
      {toast && <Toast toast={toast} onClose={() => setToast(null)} />}
    </div>
  );
}
