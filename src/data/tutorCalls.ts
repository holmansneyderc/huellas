import { restRequest } from './supabaseApi';

export const callOutcomes = {
  contactado: 'Tutor contactado',
  sin_respuesta: 'Sin respuesta',
  numero_incorrecto: 'Número incorrecto',
} as const;
export type CallOutcome = keyof typeof callOutcomes;
export interface TutorCall {
  id: string;
  outcome: CallOutcome;
  note: string | null;
  recordedAt: string;
  author: string;
}

interface CallRow {
  id: string;
  outcome: CallOutcome;
  note: string | null;
  recorded_at: string;
  author: { display_name: string };
}

export async function loadTutorCalls(requestId: string): Promise<TutorCall[]> {
  const query = new URLSearchParams({
    request_id: 'eq.' + requestId,
    select: 'id,outcome,note,recorded_at,author:profiles!recorded_by(display_name)',
    order: 'recorded_at.desc,id.desc',
    limit: '200',
  });
  const calls: TutorCall[] = [];
  while (true) {
    const result = await restRequest('tutor_calls?' + query);
    if (!Array.isArray(result)) throw new Error('No se pudo leer la bitácora.');
    for (const row of result as CallRow[]) {
      if (!row || !Object.hasOwn(callOutcomes, row.outcome) || !row.author?.display_name) {
        throw new Error('La bitácora devolvió un registro no válido.');
      }
      calls.push({ id: row.id, outcome: row.outcome, note: row.note, recordedAt: row.recorded_at, author: row.author.display_name });
    }
    if (result.length < 200) return calls;
    const last = calls[calls.length - 1];
    query.set('or', '(recorded_at.lt.' + last.recordedAt + ',and(recorded_at.eq.' + last.recordedAt + ',id.lt.' + last.id + '))');
  }
}

export async function recordTutorCall(id: string, requestId: string, outcome: CallOutcome, note: string): Promise<void> {
  await restRequest('rpc/huellas_record_tutor_call', { p_id: id, p_request_id: requestId, p_outcome: outcome, p_note: note.trim() || null });
}
