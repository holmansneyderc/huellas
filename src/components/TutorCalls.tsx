import { FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { CallOutcome, callOutcomes, loadTutorCalls, recordTutorCall, TutorCall } from '../data/tutorCalls';
import { Visit } from '../types';

interface Props {
  visit: Visit;
}

const bogotaTime = new Intl.DateTimeFormat('es-CO', {
  timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short',
});

export function TutorCalls({ visit }: Props) {
  const [calls, setCalls] = useState<TutorCall[]>([]);
  const [outcome, setOutcome] = useState<CallOutcome | ''>('');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loaded, setLoaded] = useState(false);
  const pending = useRef<{ key: string; id: string } | null>(null);
  const reading = useRef(0);
  const submitting = useRef(false);
  const refresh = useCallback(async () => {
    const version = ++reading.current;
    setLoading(true);
    setError('');
    try {
      let rows: TutorCall[];
      if (visit.requestId) rows = await loadTutorCalls(visit.requestId);
      else throw new Error('No se encontró la solicitud en Supabase.');
      if (reading.current === version) { setCalls(rows); setLoaded(true); }
    } catch (err) {
      if (reading.current === version) setError(err instanceof Error ? err.message : 'No se pudieron consultar las llamadas.');
    } finally {
      if (reading.current === version) setLoading(false);
    }
  }, [visit.requestId]);

  useEffect(() => {
    void refresh();
    return () => { reading.current++; };
  }, [refresh]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!outcome || submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const key = JSON.stringify([visit.id, outcome, note.trim()]);
      if (pending.current?.key !== key) pending.current = { key, id: crypto.randomUUID() };
      const id = pending.current.id;
      if (visit.requestId) {
        await recordTutorCall(id, visit.requestId, outcome, note);
      } else throw new Error('No se encontró la solicitud en Supabase.');
      pending.current = null;
      setOutcome('');
      setNote('');
      setNotice('Llamada registrada.');
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar la llamada.');
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  const input = 'rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs';
  return <section aria-label="Llamadas al tutor" className="flex flex-col gap-gutter-md border-t border-light-outline-variant pt-gutter-md">
    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
      <h4 className="font-headline text-title-lg">Llamadas al tutor</h4>
      <button type="button" onClick={() => void refresh()} disabled={loading || saving} className="text-light-primary underline">Actualizar llamadas</button>
    </div>
    {loading && <p role="status">Consultando llamadas…</p>}
    {error && <p role="alert" className="text-light-error">{error}</p>}
    {loaded && !loading && calls.length === 0 && <p>Sin llamadas registradas.</p>}
    {calls.length > 0 && <ol className="flex flex-col gap-gutter-sm">{calls.map(call => <li key={call.id} className="rounded border border-light-outline-variant p-gutter-sm">
      <strong>{callOutcomes[call.outcome]}</strong>
      <p className="text-body-sm"><time dateTime={call.recordedAt}>{bogotaTime.format(new Date(call.recordedAt))}</time> · {call.author}</p>
      {call.note && <p className="whitespace-pre-wrap break-words">{call.note}</p>}
    </li>)}</ol>}
    <form onSubmit={submit} className="grid gap-gutter-sm sm:grid-cols-2">
      <label className="flex flex-col gap-1">Resultado de la llamada
        <select required value={outcome} disabled={saving} onChange={e => setOutcome(e.target.value as CallOutcome | '')} className={input}>
          <option value="">Seleccionar resultado</option>
          {Object.entries(callOutcomes).map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">Nota (opcional)
        <textarea maxLength={1000} rows={2} value={note} disabled={saving} onChange={e => setNote(e.target.value)} className={input} />
      </label>
      <button type="submit" disabled={saving || !outcome} className="justify-self-start rounded bg-light-primary px-gutter-md py-gutter-sm text-light-on-primary disabled:opacity-50">
        {saving ? 'Guardando…' : 'Registrar llamada'}
      </button>
      {notice && <p role="status">{notice}</p>}
    </form>
  </section>;
}
