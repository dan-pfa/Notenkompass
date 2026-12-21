import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from 'react';
import {
  AlertTriangle,
  Atom,
  BookOpen,
  Brain,
  Briefcase,
  Calculator,
  CheckCircle2,
  Code,
  Dna,
  Dumbbell,
  FlaskConical,
  Globe,
  Heart,
  Landmark,
  Languages,
  MessageCircle,
  Music,
  Palette,
  Scale,
  Sparkles,
  Theater,
  X,
  type LucideIcon,
} from 'lucide-react';
import { EXAM_META, type AppData } from '../types';
import { POINT_OPTIONS_DESC, gradeInfo } from '../lib/grades';
import { getExamRoleForSubject } from '../lib/abi';

const ICON_MAP: Record<string, LucideIcon> = {
  book: BookOpen,
  calculator: Calculator,
  languages: Languages,
  dna: Dna,
  landmark: Landmark,
  flask: FlaskConical,
  atom: Atom,
  scale: Scale,
  globe: Globe,
  code: Code,
  music: Music,
  palette: Palette,
  dumbbell: Dumbbell,
  briefcase: Briefcase,
  message: MessageCircle,
  theater: Theater,
  brain: Brain,
  heart: Heart,
  sparkles: Sparkles,
};

export function SubjectIcon({ icon, size = 20 }: { icon: string; size?: number }) {
  const Icon = ICON_MAP[icon] ?? BookOpen;
  return <Icon size={size} strokeWidth={1.9} aria-hidden="true" />;
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'NP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function displayName(name: string): string {
  const trimmed = name.trim();
  if (!trimmed || /^mein profil$/i.test(trimmed)) return '';
  return trimmed;
}

export function subjectRoleLabel(data: AppData, subjectId: string): string {
  const subject = data.subjects.find((item) => item.id === subjectId);
  if (!subject) return '';
  const role = getExamRoleForSubject(data, subjectId);
  if (role !== null) {
    const meta = EXAM_META[role];
    const level = meta.eA ? 'eA · schriftlich' : meta.written ? 'schriftlich' : 'mündlich';
    return `${subject.track} · ${meta.short} · ${level}`;
  }
  if (subject.requiredCount === 4) return `${subject.track} · Pflichtfach`;
  if (subject.requirementGroup === 'musik-kunst') return `${subject.track} · Musik/Kunst: 2 Halbjahre`;
  if (subject.requirementGroup === 'naturwissenschaft') return `${subject.track} · Naturwissenschaft: 4 Halbjahre`;
  if (subject.requiredCount === 2) return `${subject.track} · Pflicht: 2 Halbjahre`;
  return `${subject.track} · ${subject.category}`;
}

/* Overlays werden gestapelt, damit Escape immer nur die oberste Ebene schließt. */
const overlayStack: symbol[] = [];

export function useOverlay(onClose: () => void) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const id = Symbol('overlay');
    overlayStack.push(id);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && overlayStack[overlayStack.length - 1] === id) {
        event.preventDefault();
        onCloseRef.current();
      }
    };
    document.addEventListener('keydown', handleKey);

    return () => {
      document.removeEventListener('keydown', handleKey);
      const index = overlayStack.indexOf(id);
      if (index >= 0) overlayStack.splice(index, 1);
      if (overlayStack.length === 0) document.body.style.overflow = previousOverflow;
    };
  }, []);
}

export function PointPicker({
  value,
  onChange,
}: {
  value: number | null;
  onChange: (points: number) => void;
}) {
  return (
    <div className="point-grid" role="group" aria-label="Punkte auswählen">
      {POINT_OPTIONS_DESC.map((points, index) => {
        const info = gradeInfo(points);
        return (
          <button
            key={points}
            type="button"
            style={{ '--point-i': index } as CSSProperties}
            className={`point-btn tone-${info.tone} ${value === points ? 'is-selected' : ''}`}
            aria-pressed={value === points}
            aria-label={`${points} Punkte, Note ${info.label}, ${info.word}`}
            onClick={() => onChange(points)}
          >
            <strong>{points}</strong>
            <span>{info.label}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Modal({
  title,
  eyebrow,
  onClose,
  children,
  footer,
  width = 560,
}: {
  title: string;
  eyebrow?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
}) {
  useOverlay(onClose);
  const titleId = useId();
  const panelRef = useRef<HTMLDivElement>(null);

  // Fokus beim Öffnen in den Dialog setzen, im Dialog halten und danach zurückgeben.
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const getFocusable = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((element) => element.getClientRects().length > 0);
    const initial =
      panel.querySelector<HTMLElement>(
        '.modal-body input:not([disabled]):not([type="file"]), .modal-body select:not([disabled]), .modal-body textarea:not([disabled])',
      ) ?? panel;
    initial.focus({ preventScroll: true });

    const handleKey = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      const active = document.activeElement;
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus({ preventScroll: true });
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (active === panel || !panel.contains(active)) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('keydown', handleKey);
      if (previous && document.contains(previous)) previous.focus({ preventScroll: true });
    };
  }, []);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        ref={panelRef}
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        style={{ maxWidth: width }}
      >
        <header className="modal-head">
          <div>
            {eyebrow && <span className="eyebrow">{eyebrow}</span>}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button type="button" className="icon-btn" aria-label="Schließen" onClick={onClose}>
            <X size={19} />
          </button>
        </header>
        <div className="modal-body">{children}</div>
        {footer && <footer className="modal-foot">{footer}</footer>}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  danger = false,
  onConfirm,
  onCancel,
}: {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      width={460}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            Abbrechen
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-body">
        <span className={`confirm-icon ${danger ? 'is-danger' : ''}`}>
          <AlertTriangle size={21} />
        </span>
        <p>{text}</p>
      </div>
    </Modal>
  );
}

export function Toast({
  toast,
  onClose,
}: {
  toast: { id: number; text: string; tone?: 'success' | 'warn' };
  onClose: () => void;
}) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isWarn = toast.tone === 'warn';

  useEffect(() => {
    const timer = window.setTimeout(() => onCloseRef.current(), isWarn ? 4800 : 3200);
    return () => window.clearTimeout(timer);
  }, [toast.id, isWarn]);

  return (
    <div
      className={`toast ${isWarn ? 'is-warn' : ''}`}
      role={isWarn ? 'alert' : 'status'}
      aria-live={isWarn ? 'assertive' : 'polite'}
    >
      {isWarn ? (
        <AlertTriangle size={18} aria-hidden="true" />
      ) : (
        <CheckCircle2 size={18} aria-hidden="true" />
      )}
      <span>{toast.text}</span>
      <button type="button" aria-label="Hinweis schließen" onClick={onClose}>
        <X size={15} />
      </button>
    </div>
  );
}
