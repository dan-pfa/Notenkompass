import type { RequiredCount, RequirementGroup, SubjectTrack } from '../types';

export interface SubjectTemplate {
  name: string;
  short: string;
  category: string;
  track: SubjectTrack;
  icon: string;
  color: string;
  requiredCount: RequiredCount;
  requirementGroup?: RequirementGroup | null;
}

export const SUBJECT_TEMPLATES: SubjectTemplate[] = [
  { name: 'Mathematik', short: 'M', category: 'MINT', track: 'LK', icon: 'calculator', color: '#3B76D6', requiredCount: 4 },
  { name: 'Physik', short: 'PH', category: 'MINT', track: 'LK', icon: 'atom', color: '#4F6D9A', requiredCount: 0, requirementGroup: 'naturwissenschaft' },
  { name: 'Chemie', short: 'CH', category: 'MINT', track: 'LK', icon: 'flask', color: '#2B9A8C', requiredCount: 0, requirementGroup: 'naturwissenschaft' },
  { name: 'Deutsch', short: 'D', category: 'Sprachen', track: 'GK', icon: 'book', color: '#D9654A', requiredCount: 4 },
  { name: 'Geschichte', short: 'GES', category: 'Gesellschaft', track: 'GK', icon: 'landmark', color: '#B26B3E', requiredCount: 4 },
  { name: 'Englisch', short: 'E', category: 'Sprachen', track: 'GK', icon: 'languages', color: '#8A6BD1', requiredCount: 0 },
  { name: 'Spanisch', short: 'SPA', category: 'Sprachen', track: 'GK', icon: 'languages', color: '#D69528', requiredCount: 0 },
  { name: 'Geografie', short: 'GEO', category: 'Gesellschaft', track: 'WPF', icon: 'globe', color: '#3B8C6A', requiredCount: 0 },
  { name: 'Musik', short: 'MU', category: 'Kunst & Sport', track: 'WPF', icon: 'music', color: '#C65888', requiredCount: 0, requirementGroup: 'musik-kunst' },
  { name: 'Sport', short: 'SP', category: 'Kunst & Sport', track: 'WPF', icon: 'dumbbell', color: '#D69528', requiredCount: 0 },
  { name: 'Informatik', short: 'INF', category: 'MINT', track: 'WPF', icon: 'code', color: '#5278C8', requiredCount: 0 },
  { name: 'Religion', short: 'REL', category: 'Gesellschaft', track: 'WPF', icon: 'heart', color: '#5C7896', requiredCount: 0 },
  { name: 'Biologie', short: 'BIO', category: 'MINT', track: 'LK', icon: 'dna', color: '#5B8F2E', requiredCount: 0, requirementGroup: 'naturwissenschaft' },
  { name: 'Politik', short: 'POL', category: 'Gesellschaft', track: 'GK', icon: 'scale', color: '#5C7896', requiredCount: 0 },
  { name: 'Wirtschaft', short: 'WIR', category: 'Gesellschaft', track: 'GK', icon: 'briefcase', color: '#C65888', requiredCount: 0 },
  { name: 'Kunst', short: 'KU', category: 'Kunst & Sport', track: 'WPF', icon: 'palette', color: '#D9654A', requiredCount: 0, requirementGroup: 'musik-kunst' },
  { name: 'Ethik', short: 'ETH', category: 'Gesellschaft', track: 'WPF', icon: 'message', color: '#B26B3E', requiredCount: 0 },
  { name: 'Französisch', short: 'F', category: 'Sprachen', track: 'GK', icon: 'languages', color: '#3B76D6', requiredCount: 0 },
  { name: 'Latein', short: 'LAT', category: 'Sprachen', track: 'GK', icon: 'book', color: '#8A6BD1', requiredCount: 0 },
  { name: 'Darstellendes Spiel', short: 'DS', category: 'Kunst & Sport', track: 'WPF', icon: 'theater', color: '#8A6BD1', requiredCount: 0 },
  { name: 'Psychologie', short: 'PSY', category: 'Gesellschaft', track: 'GK', icon: 'brain', color: '#C65888', requiredCount: 0 },
];

export const SUBJECT_CATEGORIES = ['Sprachen', 'MINT', 'Gesellschaft', 'Kunst & Sport', 'Sonstiges'];

export const SUBJECT_COLORS = [
  '#5B8F2E',
  '#3B76D6',
  '#D9654A',
  '#8A6BD1',
  '#D69528',
  '#2B9A8C',
  '#C65888',
  '#5C7896',
  '#B26B3E',
  '#3B8C6A',
];

export const SUBJECT_ICON_OPTIONS = [
  { id: 'book', label: 'Buch' },
  { id: 'calculator', label: 'Rechner' },
  { id: 'languages', label: 'Sprache' },
  { id: 'dna', label: 'Biologie' },
  { id: 'landmark', label: 'Geschichte' },
  { id: 'flask', label: 'Chemie' },
  { id: 'atom', label: 'Physik' },
  { id: 'scale', label: 'Politik' },
  { id: 'globe', label: 'Geografie' },
  { id: 'code', label: 'Informatik' },
  { id: 'music', label: 'Musik' },
  { id: 'palette', label: 'Kunst' },
  { id: 'dumbbell', label: 'Sport' },
  { id: 'briefcase', label: 'Wirtschaft' },
  { id: 'message', label: 'Ethik' },
  { id: 'theater', label: 'Theater' },
  { id: 'brain', label: 'Psychologie' },
  { id: 'heart', label: 'Religion' },
  { id: 'sparkles', label: 'Allgemein' },
];
