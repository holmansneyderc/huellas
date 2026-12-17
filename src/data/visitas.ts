import type { Visit } from "../types";

export const TIME_SLOTS = [
  '08:00–10:00',
  '10:00–12:00',
  '14:00–16:00',
  '16:00–18:00',
] as const;

export const SPECIES_OPTIONS = [
  'Gata · Mestiza',
  'Perro · Criollo',
  'Gato · Siamés',
  'Perra · Golden',
  'Perra · Labrador',
  'Gato · Persa',
  'Perro · Beagle',
] as const;

export function normalizeText(str: string): string {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function normalizeCedula(str: string): string {
  return String(str || '').replace(/[.\s-]/g, '').trim();
}

export function isNumericQuery(q: string): boolean {
  const cleaned = normalizeCedula(q);
  return cleaned.length > 0 && /^\d+$/.test(cleaned);
}

export function searchCases(visits: Visit[], query: string): Visit[] {
  const trimmed = query.trim();
  if (!trimmed) return [];
  if (isNumericQuery(trimmed)) {
    const targetCedula = normalizeCedula(trimmed);
    return visits.filter((v) => normalizeCedula(v.cedula) === targetCedula);
  }
  const target = normalizeText(trimmed);
  return visits.filter(v => [v.mascota, v.tutor, v.id].some(text => normalizeText(text).includes(target)));
}
