import { useState, type CSSProperties, type FormEvent } from 'react';
import { Sparkles, Trash2 } from 'lucide-react';
import {
  SUBJECT_CATEGORIES,
  SUBJECT_COLORS,
  SUBJECT_ICON_OPTIONS,
  SUBJECT_TEMPLATES,
} from '../data/templates';
import {
  SUBJECT_TRACKS,
  SUBJECT_TRACK_META,
  type AppData,
  type RequirementGroup,
  type Subject,
  type SubjectTrack,
} from '../types';
import { Modal, SubjectIcon } from './ui';

export interface SubjectDraft {
  name: string;
  short: string;
  icon: string;
  color: string;
  category: string;
  track: SubjectTrack;
  requiredCount: 0 | 2 | 4;
  requirementGroup: RequirementGroup | null;
}

export function SubjectModal({
  data,
  initial,
  onClose,
  onSave,
  onDeleteRequest,
}: {
  data: AppData;
  initial?: { subjectId?: string };
  onClose: () => void;
  onSave: (draft: SubjectDraft, subjectId?: string) => void;
  onDeleteRequest: (subjectId: string) => void;
}) {
  const existing: Subject | undefined = initial?.subjectId
    ? data.subjects.find((subject) => subject.id === initial.subjectId)
    : undefined;

  const [templateKey, setTemplateKey] = useState<string | null>(existing ? null : null);
  const [name, setName] = useState(existing?.name ?? '');
  const [short, setShort] = useState(existing?.short ?? '');
  const [category, setCategory] = useState(existing?.category ?? 'Sonstiges');
  const [track, setTrack] = useState<SubjectTrack>(existing?.track ?? 'GK');
  const [icon, setIcon] = useState(existing?.icon ?? 'book');
  const [color, setColor] = useState(existing?.color ?? SUBJECT_COLORS[0]);
  const [requirement, setRequirement] = useState<string>(
    existing?.requirementGroup ?? String(existing?.requiredCount ?? 0),
  );

  const applyTemplate = (key: string) => {
    setTemplateKey(key);
    if (key === '__custom__') {
      setName('');
      setShort('');
      setCategory('Sonstiges');
      setTrack('GK');
      setIcon('sparkles');
      setColor(SUBJECT_COLORS[0]);
      setRequirement('0');
      return;
    }
    const template = SUBJECT_TEMPLATES.find((item) => item.name === key);
    if (!template) return;
    setName(template.name);
    setShort(template.short);
    setCategory(template.category);
    setTrack(template.track);
    setIcon(template.icon);
    setColor(template.color);
    setRequirement(template.requirementGroup ?? String(template.requiredCount));
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    const fallbackShort = trimmed.replace(/[^A-Za-zÄÖÜäöü]/g, '').slice(0, 3).toUpperCase();
    const requirementGroup: RequirementGroup | null =
      requirement === 'musik-kunst' || requirement === 'naturwissenschaft' ? requirement : null;
    const requiredCount: 0 | 2 | 4 =
      requirementGroup === null && (requirement === '2' || requirement === '4')
        ? (Number(requirement) as 2 | 4)
        : 0;
    onSave(
      {
        name: trimmed,
        short: (short.trim() || fallbackShort || 'F').toUpperCase().slice(0, 4),
        icon,
        color,
        category,
        track,
        requiredCount,
        requirementGroup,
      },
      existing?.id,
    );
  };

  return (
    <Modal
      title={existing ? 'Fach bearbeiten' : 'Neues Fach'}
      eyebrow={existing ? existing.name : 'Fächer'}
      onClose={onClose}
      width={660}
      footer={
        <>
          {existing && (
            <button
              type="button"
              className="btn btn-danger-ghost modal-delete"
              onClick={() => onDeleteRequest(existing.id)}
            >
              <Trash2 size={16} aria-hidden="true" />
              Fach löschen
            </button>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Abbrechen
          </button>
          <button type="submit" form="subject-form" className="btn btn-primary" disabled={!name.trim()}>
            {existing ? 'Änderungen speichern' : 'Fach hinzufügen'}
          </button>
        </>
      }
    >
      <form id="subject-form" className="form-stack" onSubmit={handleSubmit}>
        {!existing && (
          <div className="template-section">
            <div className="field-label-row">
              <span className="field-label">Vorlage wählen</span>
              <small>optional – du kannst alles anpassen</small>
            </div>
            <div className="template-grid" role="group" aria-label="Fachvorlagen">
              <button
                type="button"
                className={`template-tile ${templateKey === '__custom__' ? 'is-active' : ''}`}
                onClick={() => applyTemplate('__custom__')}
              >
                <span
                  className="template-icon"
                  style={{ '--subject': 'var(--muted)' } as CSSProperties}
                >
                  <Sparkles size={17} aria-hidden="true" />
                </span>
                <span>Eigenes Fach</span>
              </button>
              {SUBJECT_TEMPLATES.map((template) => (
                <button
                  key={template.name}
                  type="button"
                  className={`template-tile ${templateKey === template.name ? 'is-active' : ''}`}
                  onClick={() => applyTemplate(template.name)}
                >
                  <span
                    className="template-icon"
                    style={{ '--subject': template.color } as CSSProperties}
                  >
                    <SubjectIcon icon={template.icon} size={17} />
                  </span>
                  <span>{template.name}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="form-grid two">
          <label className="field field-wide">
            <span className="field-label">Fachname</span>
            <input
              type="text"
              value={name}
              autoFocus={Boolean(existing)}
              maxLength={50}
              placeholder="z. B. Mathematik"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <label className="field field-short">
            <span className="field-label">Kürzel</span>
            <input
              type="text"
              value={short}
              maxLength={4}
              placeholder="M"
              onChange={(event) => setShort(event.target.value.toUpperCase())}
            />
          </label>
        </div>

        <div className="form-grid two">
          <label className="field">
            <span className="field-label">Bereich</span>
            <select
              value={track}
              onChange={(event) => setTrack(event.target.value as SubjectTrack)}
            >
              {SUBJECT_TRACKS.map((item) => (
                <option key={item} value={item}>
                  {item} · {SUBJECT_TRACK_META[item].label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Kategorie</span>
            <select value={category} onChange={(event) => setCategory(event.target.value)}>
              {SUBJECT_CATEGORIES.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </label>
        </div>

        <label className="field">
          <span className="field-label">Einbringungspflicht in Block I</span>
          <select value={requirement} onChange={(event) => setRequirement(event.target.value)}>
            <option value="0">Keine automatische Pflicht</option>
            <option value="2">2 Halbjahre im Einzelfach</option>
            <option value="4">Alle 4 Halbjahre (Pflichtfach)</option>
            <option value="musik-kunst">Musik oder Kunst: 2 Halbjahre wahlweise</option>
            <option value="naturwissenschaft">
              Naturwissenschaft: 4 Halbjahre verpflichtend
            </option>
          </select>
        </label>
        <p className="field-hint block-hint">
          Prüfungsfächer werden automatisch mit allen vier Halbjahren eingebracht. Englisch ist kein
          Pflichtfach. Für die Naturwissenschaft zählen Biologie, Chemie und Physik.
        </p>

        <div className="field">
          <span className="field-label">Farbe</span>
          <div className="color-row" role="group" aria-label="Farbe auswählen">
            {SUBJECT_COLORS.map((item) => (
              <button
                key={item}
                type="button"
                className={`color-dot ${color === item ? 'is-active' : ''}`}
                style={{ '--swatch': item } as CSSProperties}
                aria-label={`Farbe ${item}`}
                aria-pressed={color === item}
                onClick={() => setColor(item)}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <span className="field-label">Symbol</span>
          <div className="icon-picker" role="group" aria-label="Symbol auswählen">
            {SUBJECT_ICON_OPTIONS.map((option) => (
              <button
                key={option.id}
                type="button"
                className={`icon-option ${icon === option.id ? 'is-active' : ''}`}
                style={{ '--subject': color } as CSSProperties}
                aria-label={option.label}
                aria-pressed={icon === option.id}
                title={option.label}
                onClick={() => setIcon(option.id)}
              >
                <SubjectIcon icon={option.id} size={18} />
              </button>
            ))}
          </div>
        </div>
      </form>
    </Modal>
  );
}
