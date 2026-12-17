import { NewVisitData, Professional, Visit } from '../types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.replace(/\/+$/, '');
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseAnonKey !== 'replace_with_the_project_anon_key',
);

interface AuthSession {
  accessToken: string;
  refreshToken: string;
  userId: string;
  email: string;
  expiresAt: number;
}

interface RequestNumberRow {
  request_id: string;
  request_number: number;
}

const sessionKey = 'huellas.auth:' + (supabaseUrl ?? '');
let currentSession = restoreSession();
let authAttempt = 0;
let pendingSubmission: { payload: string; id: string } | null = null;

function restoreSession(): AuthSession | null {
  if (!isSupabaseConfigured) return null;
  try {
    const raw = sessionStorage.getItem(sessionKey);
    if (!raw) return null;
    const data: unknown = JSON.parse(raw);
    if (isRecord(data) && typeof data.accessToken === 'string' && data.accessToken.length > 0
        && typeof data.refreshToken === 'string' && data.refreshToken.length > 0
        && typeof data.userId === 'string' && data.userId.length > 0
        && typeof data.email === 'string' && typeof data.expiresAt === 'number'
        && Number.isFinite(data.expiresAt) && data.expiresAt > 0) {
      return {
        accessToken: data.accessToken, refreshToken: data.refreshToken,
        userId: data.userId, email: data.email, expiresAt: data.expiresAt,
      };
    }
  } catch {
    // Private browsing can disallow sessionStorage.
  }
  try { sessionStorage.removeItem(sessionKey); } catch { /* memory-only session */ }
  return null;
}

function setSession(session: AuthSession | null): void {
  currentSession = session;
  if (!session) pendingSubmission = null;
  try {
    if (session) sessionStorage.setItem(sessionKey, JSON.stringify(session));
    else sessionStorage.removeItem(sessionKey);
  } catch { /* This tab can still operate without persistent storage. */ }
}

export const SESSION_EXPIRED_EVENT = 'huellas:session-expired';

function expireSession(session: AuthSession): void {
  if (currentSession !== session) return;
  setSession(null);
  window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
}

export function hasStoredSession(): boolean {
  return currentSession !== null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

async function readResponse(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
}

function getErrorMessage(value: unknown, fallback: string): string {
  if (isRecord(value)) {
    for (const key of ['message', 'msg', 'error_description', 'error']) {
      if (typeof value[key] === 'string' && value[key]) return value[key];
    }
  }
  return fallback;
}

function requireConfiguration(): { url: string; anonKey: string } {
  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseAnonKey === 'replace_with_the_project_anon_key'
  ) {
    throw new Error('Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.');
  }
  return { url: supabaseUrl, anonKey: supabaseAnonKey };
}

function parseAuthSession(value: unknown, previous?: AuthSession): AuthSession {
  if (!isRecord(value)) throw new Error('Supabase devolvió una sesión no válida.');

  const user = isRecord(value.user) ? value.user : null;
  const accessToken = value.access_token;
  const refreshToken = value.refresh_token;
  const userId = user?.id ?? previous?.userId;
  const email = user?.email ?? previous?.email;
  const expiresIn = typeof value.expires_in === 'number' ? value.expires_in : 3600;

  if (
    typeof accessToken !== 'string' ||
    typeof refreshToken !== 'string' ||
    typeof userId !== 'string' ||
    typeof email !== 'string'
  ) {
    throw new Error('Supabase no devolvió los datos necesarios para iniciar sesión.');
  }

  return {
    accessToken,
    refreshToken,
    userId,
    email,
    expiresAt:
      typeof value.expires_at === 'number'
        ? value.expires_at * 1000
        : Date.now() + expiresIn * 1000,
  };
}

export async function signInCoordinator(email: string, password: string): Promise<void> {
  const { url, anonKey } = requireConfiguration();
  const attempt = ++authAttempt;
  setSession(null);
  const response = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const body = await readResponse(response);

  if (!response.ok) {
    throw new Error(getErrorMessage(body, 'No se pudo iniciar sesión.'));
  }

  if (attempt !== authAttempt) throw new Error('El inicio de sesión fue cancelado.');
  setSession(parseAuthSession(body));
}

// A signup only creates an Auth identity. The server checks the invitation and confirmed email.
export async function signUpProfessional(email: string, password: string): Promise<void> {
  const { url, anonKey } = requireConfiguration();
  const returnTo = encodeURIComponent(window.location.origin + window.location.pathname);
  const response = await fetch(url + '/auth/v1/signup?redirect_to=' + returnTo, {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: email.trim(), password }),
  });
  const body = await readResponse(response);
  if (!response.ok) throw new Error(getErrorMessage(body, 'No se pudo registrar la cuenta.'));
}

export async function getAccessRole(): Promise<'coordinator' | 'professional' | null> {
  const session = await getValidSession();
  const path = 'profiles?select=role,active&id=eq.' + encodeURIComponent(session.userId);
  let rows = await restRequest(path);
  if (Array.isArray(rows) && rows.length === 0) {
    if (await restRequest('rpc/huellas_claim_invitation', {}) !== true) return null;
    rows = await restRequest(path);
  }
  if (!Array.isArray(rows) || !isRecord(rows[0]) || rows[0].active !== true) return null;
  if (rows[0].role === 'admin' || rows[0].role === 'coordinator') return 'coordinator';
  if (rows[0].role !== 'professional') return null;
  const linked = await restRequest('professionals?select=id&active=eq.true&profile_id=eq.' + encodeURIComponent(session.userId));
  if (Array.isArray(linked) && linked.length > 0) return 'professional';
  return await restRequest('rpc/huellas_claim_invitation', {}) === true ? 'professional' : null;
}

export async function hasCoordinatorProfile(): Promise<boolean> {
  return (await getAccessRole()) === 'coordinator';
}

let refreshInFlight: { session: AuthSession; result: Promise<AuthSession> } | null = null;

function getValidSession(): Promise<AuthSession> {
  if (!currentSession) return Promise.reject(new Error('Inicia sesión para continuar.'));
  if (currentSession.expiresAt > Date.now() + 60_000) return Promise.resolve(currentSession);
  if (refreshInFlight?.session === currentSession) return refreshInFlight.result;

  const session = currentSession;
  const result = refreshSession(session).finally(() => {
    if (refreshInFlight?.session === session) refreshInFlight = null;
  });
  refreshInFlight = { session, result };
  return result;
}

async function refreshSession(session: AuthSession): Promise<AuthSession> {
  const { url, anonKey } = requireConfiguration();
  const response = await fetch(url + '/auth/v1/token?grant_type=refresh_token', {
    method: 'POST',
    headers: { apikey: anonKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh_token: session.refreshToken }),
  });
  const body = await readResponse(response);
  if (currentSession !== session) throw new Error('La sesión cambió. Vuelve a ingresar.');
  if (!response.ok) {
    if (response.status === 400 || response.status === 401 || response.status === 403) expireSession(session);
    throw new Error(getErrorMessage(body, 'No se pudo renovar la sesión.'));
  }
  const renewed = parseAuthSession(body, session);
  setSession(renewed);
  return renewed;
}

export async function restRequest(path: string, payload?: Record<string, unknown>): Promise<unknown> {
  const { url, anonKey } = requireConfiguration();
  const session = await getValidSession();
  const response = await fetch(url + '/rest/v1/' + path, {
    method: payload ? 'POST' : 'GET',
    cache: 'no-store',
    headers: { apikey: anonKey, Authorization: 'Bearer ' + session.accessToken, 'Content-Type': 'application/json' },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const body = await readResponse(response);
  if (!response.ok) {
    if (response.status === 401) expireSession(session);
    throw new Error(getErrorMessage(body, 'No se pudo completar la operación en Supabase.'));
  }
  return body;
}

export async function signOutCoordinator(): Promise<void> {
  const { url, anonKey } = requireConfiguration();
  authAttempt++;
  const session = currentSession;
  setSession(null);
  if (!session) return;

  const response = await fetch(`${url}/auth/v1/logout`, {
    method: 'POST',
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${session.accessToken}`,
    },
  });
  const body = await readResponse(response);

  if (!response.ok) {
    throw new Error(getErrorMessage(body, 'No se pudo cerrar la sesión en Supabase.'));
  }
}

function parseRequestNumber(value: unknown): RequestNumberRow {
  const row = Array.isArray(value) ? value[0] : value;
  if (
    !isRecord(row) ||
    typeof row.request_id !== 'string' ||
    (typeof row.request_number !== 'number' && typeof row.request_number !== 'string')
  ) {
    throw new Error(
      'Supabase aceptó la solicitud, pero no devolvió un folio válido. Comprueba la base antes de reenviarla.',
    );
  }

  const requestNumber = Number(row.request_number);
  if (!Number.isSafeInteger(requestNumber)) {
    throw new Error('Supabase devolvió un número de solicitud no válido.');
  }

  return { request_id: row.request_id, request_number: requestNumber };
}

function getPetDetails(especie: string): { species: string; breed: string; sex: string } {
  const [type = '', breed = ''] = especie.split('·').map((part) => part.trim());
  const normalizedType = type.toLocaleLowerCase('es-CO');

  if (normalizedType.includes('perr')) {
    return {
      species: 'dog',
      breed,
      sex: normalizedType === 'perra' ? 'female' : 'male',
    };
  }
  if (normalizedType.includes('gat')) {
    return {
      species: 'cat',
      breed,
      sex: normalizedType === 'gata' ? 'female' : 'male',
    };
  }
  return { species: 'other', breed, sex: 'unknown' };
}

function parseRequestedWindow(date: string, slot: string): [string, string] {
  const times = slot.split(/\s*[–—-]\s*/);
  if (times.length !== 2) throw new Error('Selecciona una franja horaria válida.');

  const start = new Date(`${date}T${times[0]}:00-05:00`);
  const end = new Date(`${date}T${times[1]}:00-05:00`);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    throw new Error('Selecciona una fecha y una franja horaria válidas.');
  }

  return [start.toISOString(), end.toISOString()];
}

function formatRequestDate(date: string): string {
  return new Intl.DateTimeFormat('es-CO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })
    .format(new Date(`${date}T12:00:00Z`))
    .replace(/\./g, '');
}

export async function createServiceRequest(data: NewVisitData): Promise<Visit> {
  const session = await getValidSession();
  const [requestedStartAt, requestedEndAt] = parseRequestedWindow(
    data.fechaTentativa,
    data.franja,
  );
  const pet = getPetDetails(data.especie);
  const payload = JSON.stringify([session.userId, data]);
  if (pendingSubmission?.payload !== payload) {
    pendingSubmission = { payload, id: crypto.randomUUID() };
  }
  const submission = pendingSubmission;

  const body = await restRequest('rpc/create_service_request', {
    p_submission_id: submission.id,
    p_tutor_name: data.tutor,
    p_document_number: data.cedula,
    p_phone: data.telefono,
    p_pet_name: data.mascota,
    p_pet_species: pet.species,
    p_pet_breed: pet.breed,
    p_pet_sex: pet.sex,
    p_service_name: data.servicio,
    p_address: data.domicilio,
    p_sector_name: data.sector,
    p_requested_start_at: requestedStartAt,
    p_requested_end_at: requestedEndAt,
  });
  const request = parseRequestNumber(body);
  const rows = await restRequest('huellas_agenda?select=*&request_id=eq.' + encodeURIComponent(request.request_id));
  const row = Array.isArray(rows) && rows.find(item => isRecord(item) && item.request_id === request.request_id);
  if (!row) throw new Error('No se pudo consultar la solicitud guardada. Reintenta para recuperar el mismo folio.');
  const visit = agendaVisit(row);
  if (pendingSubmission === submission) pendingSubmission = null;
  return visit;
}

function field(row: Record<string, unknown>, key: string): string {
  const value = row[key];
  if (typeof value !== 'string') throw new Error('Supabase devolvió un campo no válido: ' + key);
  return value;
}

function optionalField(row: Record<string, unknown>, key: string): string | null {
  return row[key] == null ? null : field(row, key);
}

function agendaVisit(row: unknown): Visit {
  if (!isRecord(row)) throw new Error('Supabase devolvió una visita no válida.');
  const request = parseRequestNumber(row);
  const date = field(row, 'visit_date');
  const status = row.estado;
  if (status !== 'por_asignar' && status !== 'pendiente_aceptacion'
      && status !== 'aceptada_profesional' && status !== 'confirmada') {
    throw new Error('Supabase devolvió un estado de visita desconocido.');
  }
  return {
    id: 'HC-' + date.slice(0, 4) + '-' + String(request.request_number).padStart(4, '0'),
    requestId: request.request_id,
    assignmentId: optionalField(row, 'assignment_id') ?? undefined,
    professionalHasAccount: typeof row.professional_has_account === 'boolean' ? row.professional_has_account : undefined,
    responseSource: row.response_source === 'coordinator' || row.response_source === 'professional' ? row.response_source : undefined,
    responseActor: optionalField(row, 'response_actor') ?? undefined,
    fechaISO: date,
    fecha: formatRequestDate(date),
    tutor: field(row, 'tutor'), cedula: field(row, 'cedula'), telefono: field(row, 'telefono'),
    mascota: field(row, 'mascota'), especie: field(row, 'especie'), servicio: field(row, 'servicio'),
    requiereEcografo: row.requiere_ecografo === true,
    domicilio: field(row, 'domicilio'), sector: field(row, 'sector'), franja: field(row, 'franja'),
    horaCupo: optionalField(row, 'hora_cupo'), profesional: optionalField(row, 'profesional'),
    equipo: optionalField(row, 'equipo'), estado: status, nota: field(row, 'nota'),
  };
}

export async function loadRemoteVisits(): Promise<Visit[]> {
  const visits: Visit[] = [];
  let cursor = '';
  while (true) {
    const rows = await restRequest('huellas_agenda?select=*&order=request_number.desc&limit=200' + cursor);
    if (!Array.isArray(rows)) throw new Error('Supabase devolvió una agenda no válida.');
    if (rows.length === 0) return visits;
    visits.push(...rows.map(agendaVisit));
    const last = parseRequestNumber(rows[rows.length - 1]);
    cursor = '&request_number=lt.' + last.request_number;
    if (rows.length < 200) return visits;
  }
}

function requestIdentifier(visit: Visit): string {
  if (!visit.requestId) throw new Error('Esta visita carece de un identificador de Supabase.');
  return visit.requestId;
}

export async function loadSlotOptions(visit: Visit): Promise<Professional[]> {
  const rows = await restRequest('rpc/huellas_slot_options', { p_request_id: requestIdentifier(visit) });
  if (!Array.isArray(rows)) throw new Error('Supabase devolvió cupos no válidos.');
  const professionals = new Map<string, Professional>();
  for (const row of rows) {
    if (!isRecord(row)) throw new Error('Supabase devolvió un cupo no válido.');
    const id = field(row, 'professional_id');
    const time = field(row, 'slot_time');
    const equipment = optionalField(row, 'equipment_name');
    let professional = professionals.get(id);
    if (!professional) {
      professional = {
        id, nombre: field(row, 'professional_name'), rol: field(row, 'title'),
        sectorBase: field(row, 'base_sector'), habilitaciones: [field(row, 'service_name')],
        equipo: equipment ?? 'Sin equipo requerido', tieneEcografo: visit.requiereEcografo && !!equipment,
        cupoPrincipal: time, cupoAlternativo: '', cupos: [], slotIds: {},
      };
      professionals.set(id, professional);
    }
    professional.cupos!.push(time);
    professional.slotIds![time] = field(row, 'slot_id');
    if (professional.cupos!.length === 2) professional.cupoAlternativo = time;
    if (equipment && !professional.equipo.split(' / ').includes(equipment)) professional.equipo += ' / ' + equipment;
  }
  return Array.from(professionals.values());
}

export async function reserveRemote(visit: Visit, professional: Professional, hora: string): Promise<void> {
  const slotId = professional.slotIds?.[hora];
  if (!slotId) throw new Error('Selecciona un cupo disponible.');
  await restRequest('rpc/huellas_reserve_slot', { p_request_id: requestIdentifier(visit), p_slot_id: slotId });
}

export async function respondRemote(visit: Visit, accept: boolean): Promise<void> {
  if (!visit.assignmentId) throw new Error('La visita no tiene una asignación pendiente.');
  await restRequest('rpc/respond_to_assignment', { p_assignment_id: visit.assignmentId, p_accept: accept });
}

export async function confirmRemote(visit: Visit): Promise<void> {
  await restRequest('rpc/confirm_service_request', { p_request_id: requestIdentifier(visit) });
}
