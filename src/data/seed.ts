import { AppState, Professional, Visit } from '../types';

export const STORAGE_KEY = 'huella_en_casa_state_v1';

export const SECTORS = [
  'Todos',
  'Sector Norte',
  'Sector Chapinero',
  'Sector Occidente',
  'Sector Sur',
] as const;

export const FORM_SECTORS = [
  'Sector Norte',
  'Sector Chapinero',
  'Sector Occidente',
  'Sector Sur',
] as const;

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

export const SERVICE_OPTIONS = [
  'Ecografía abdominal',
  'Consulta general',
] as const;

export const DEFAULT_VISITS: Visit[] = [
  {
    id: 'HC-2026-0101',
    fecha: '10 dic 2026',
    tutor: 'Laura Méndez',
    cedula: '1000000001',
    telefono: '310 482 1940',
    mascota: 'Luna',
    especie: 'Gata · Mestiza',
    servicio: 'Ecografía abdominal',
    requiereEcografo: true,
    domicilio: 'Cra. 11 # 64-28, Apto 402',
    sector: 'Sector Chapinero',
    franja: '10:00–12:00',
    horaCupo: '10:30',
    profesional: null,
    equipo: null,
    estado: 'por_asignar',
    nota: 'Ayuno de 6 horas indicado a la tutora.',
  },
  {
    id: 'HC-2026-0084',
    fecha: '04 dic 2026',
    tutor: 'Laura Méndez',
    cedula: '1000000001',
    telefono: '310 482 1940',
    mascota: 'Luna',
    especie: 'Gata · Mestiza',
    servicio: 'Consulta general',
    requiereEcografo: false,
    domicilio: 'Cra. 11 # 64-28, Apto 402',
    sector: 'Sector Chapinero',
    franja: '14:00–16:00',
    horaCupo: '14:30',
    profesional: 'Dr. Andrés Pardo',
    equipo: 'Maletín clínico estándar',
    estado: 'confirmada',
    nota: 'Valoración previa que derivó en solicitud de ecografía.',
  },
  {
    id: 'HC-2026-0109',
    fecha: '10 dic 2026',
    tutor: 'Andrés Felipe Ríos',
    cedula: '1020304050',
    telefono: '316 901 3342',
    mascota: 'Luna',
    especie: 'Perra · Labrador',
    servicio: 'Consulta general',
    requiereEcografo: false,
    domicilio: 'Av. Suba # 115-40, T1-204',
    sector: 'Sector Norte',
    franja: '16:00–18:00',
    horaCupo: '16:30',
    profesional: 'Dr. Felipe Gómez',
    equipo: 'Maletín clínico estándar',
    estado: 'confirmada',
    nota: 'Control de piel y oídos.',
  },
  {
    id: 'HC-2026-0102',
    fecha: '10 dic 2026',
    tutor: 'Mateo Restrepo',
    cedula: '1014238901',
    telefono: '315 290 4412',
    mascota: 'Toby',
    especie: 'Perro · Criollo',
    servicio: 'Consulta general',
    requiereEcografo: false,
    domicilio: 'Cll. 127 # 18-45, Casa 4',
    sector: 'Sector Norte',
    franja: '08:00–10:00',
    horaCupo: '09:00',
    profesional: 'Dr. Felipe Gómez',
    equipo: 'Maletín clínico',
    estado: 'confirmada',
    nota: 'Confirmada por WhatsApp a las 08:15.',
  },
  {
    id: 'HC-2026-0103',
    fecha: '10 dic 2026',
    tutor: 'Carolina Duarte',
    cedula: '52849103',
    telefono: '301 774 8831',
    mascota: 'Simba',
    especie: 'Gato · Persa',
    servicio: 'Ecografía abdominal',
    requiereEcografo: true,
    domicilio: 'Av. Boyacá # 24-90, T2-601',
    sector: 'Sector Occidente',
    franja: '10:00–12:00',
    horaCupo: '11:30',
    profesional: 'Dra. Camila Rojas',
    equipo: 'Ecógrafo portátil #EP-02',
    estado: 'pendiente_aceptacion',
    nota: 'Cupo reservado; esperando respuesta móvil.',
  },
  {
    id: 'HC-2026-0104',
    fecha: '10 dic 2026',
    tutor: 'Julián Torres',
    cedula: '80194522',
    telefono: '320 612 9045',
    mascota: 'Milo',
    especie: 'Perro · Beagle',
    servicio: 'Consulta general',
    requiereEcografo: false,
    domicilio: 'Cra. 68 # 39 Sur-14',
    sector: 'Sector Sur',
    franja: '14:00–16:00',
    horaCupo: '14:30',
    profesional: 'Dr. Andrés Pardo',
    equipo: 'Maletín clínico',
    estado: 'aceptada_profesional',
    nota: 'Profesional aceptó. Pendiente confirmar al tutor.',
  },
  {
    id: 'HC-2026-0105',
    fecha: '10 dic 2026',
    tutor: 'Sofía Castro',
    cedula: '1019044512',
    telefono: '312 835 0192',
    mascota: 'Nala',
    especie: 'Gata · Siamés',
    servicio: 'Consulta general',
    requiereEcografo: false,
    domicilio: 'Cll. 53 # 71-18, Int 3',
    sector: 'Sector Occidente',
    franja: '14:00–16:00',
    horaCupo: null,
    profesional: null,
    equipo: null,
    estado: 'por_asignar',
    nota: 'Control anual y esquema de vacunación.',
  },
  {
    id: 'HC-2026-0106',
    fecha: '10 dic 2026',
    tutor: 'Daniela Ospina',
    cedula: '1026589014',
    telefono: '318 409 7723',
    mascota: 'Kira',
    especie: 'Perra · Golden',
    servicio: 'Ecografía abdominal',
    requiereEcografo: true,
    domicilio: 'Cll. 140 # 12-30, Apto 301',
    sector: 'Sector Norte',
    franja: '16:00–18:00',
    horaCupo: '16:30',
    profesional: 'Dr. Felipe Gómez',
    equipo: 'Ecógrafo portátil #EP-01',
    estado: 'confirmada',
    nota: 'Confirmada con tutora.',
  },
];

export const PROFESSIONALS: Professional[] = [
  {
    id: 'camila-rojas',
    nombre: 'Dra. Camila Rojas',
    rol: 'Médica Veterinaria · Imagenología',
    sectorBase: 'Sector Chapinero',
    habilitaciones: ['Ecografía abdominal', 'Consulta general'],
    equipo: 'Ecógrafo portátil #EP-02',
    tieneEcografo: true,
    cupoPrincipal: '10:30',
    cupoAlternativo: '11:30',
  },
  {
    id: 'andres-pardo',
    nombre: 'Dr. Andrés Pardo',
    rol: 'Médico Veterinario · Clínica general',
    sectorBase: 'Sector Chapinero',
    habilitaciones: ['Consulta general'],
    equipo: 'Maletín clínico estándar',
    tieneEcografo: false,
    cupoPrincipal: '10:00',
    cupoAlternativo: '11:00',
  },
  {
    id: 'felipe-gomez',
    nombre: 'Dr. Felipe Gómez',
    rol: 'Médico Veterinario · Imagenología',
    sectorBase: 'Sector Norte',
    habilitaciones: ['Ecografía abdominal', 'Consulta general'],
    equipo: 'Ecógrafo portátil #EP-01',
    tieneEcografo: true,
    cupoPrincipal: '11:00',
    cupoAlternativo: '15:00',
  },
];

export function createInitialState(): AppState {
  return {
    visits: DEFAULT_VISITS.map((v) => ({ ...v })),
    activeVisitId: 'HC-2026-0101',
    slotConflict: false,
  };
}

export function loadState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppState>;
      if (Array.isArray(parsed.visits) && parsed.visits.length > 0) {
        const hasCedula = parsed.visits.some((v) => Boolean(v.cedula));
        if (hasCedula) {
          return {
            visits: parsed.visits,
            activeVisitId: parsed.activeVisitId ?? parsed.visits[0]?.id ?? null,
            slotConflict: Boolean(parsed.slotConflict),
          };
        }
      }
    }
  } catch {
    // Fallback to initial state
  }
  return createInitialState();
}

export function saveState(state: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors in restricted environments
  }
}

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
  const targetPet = normalizeText(trimmed);
  return visits.filter((v) => normalizeText(v.mascota).includes(targetPet));
}
