import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import * as api from './data/supabaseApi';
import { AppView, NewVisitData, Professional, Visit } from './types';
import { AgendaView } from './views/AgendaView';
import { AsignarProfesionalView } from './views/AsignarProfesionalView';
import { CoordinatorAccessView } from './views/CoordinatorAccessView';
import { RegistrarSolicitudView } from './views/RegistrarSolicitudView';
import { RespuestaMovilView } from './views/RespuestaMovilView';

import { GestionView } from './views/GestionView';

type Role = 'coordinator' | 'professional';
const titles = { agenda: 'Agenda de coordinación', registrar: 'Registrar solicitud', asignar: 'Asignar profesional', movil: 'Vista móvil', gestion: 'Veterinarios y cupos' };
const message = (error: unknown) => error instanceof Error ? error.message : 'No se pudo completar la operación.';

export default function App() {
  const [role, setRole] = useState<Role | null>(null);
  const [authStatus, setAuthStatus] = useState<'signed-out' | 'checking' | 'denied'>('signed-out');
  const [error, setError] = useState('');
  const [identity, setIdentity] = useState('');
  const [view, setView] = useState<AppView>('agenda');
  const session = useRef(0);

  async function authorize(epoch: number) {
    const access = await api.getAccessRole();
    if (session.current !== epoch) return;
    if (!access) {
      setAuthStatus('denied');
      setError('La cuenta no tiene un perfil activo autorizado.');
      return;
    }
    setRole(access);
    setView(access === 'professional' ? 'movil' : 'agenda');
    setError('');
  }

  useEffect(() => {
    try { localStorage.removeItem('huella_en_casa_state_v1'); } catch { /* Storage can be disabled. */ }
    if (!api.isSupabaseConfigured || !api.hasStoredSession()) return;
    const epoch = ++session.current;
    setAuthStatus('checking');
    void authorize(epoch).catch(err => {
      if (session.current === epoch) { setAuthStatus('signed-out'); setError(message(err)); }
    });
    return () => { session.current++; };
  }, []);

  useEffect(() => {
    const expired = () => {
      session.current++;
      setRole(null);
      setIdentity('');
      setAuthStatus('signed-out');
      setError('La sesión venció. Inicia sesión para continuar.');
    };
    window.addEventListener('huellas:session-expired', expired);
    return () => window.removeEventListener('huellas:session-expired', expired);
  }, []);

  useEffect(() => { document.title = (role ? titles[view] : 'Acceso') + ' — Huella en Casa'; }, [view, role]);

  async function signIn(email: string, password: string) {
    const epoch = ++session.current;
    setAuthStatus('checking');
    setError('');
    try {
      await api.signInCoordinator(email, password);
      setIdentity(email.trim());
      await authorize(epoch);
    } catch (err) {
      if (session.current === epoch) { setError(message(err)); setAuthStatus('signed-out'); }
    }
  }
  function signOut() {
    const epoch = ++session.current;
    setRole(null);
    setIdentity('');
    setAuthStatus('signed-out');
    setError('');
    void api.signOutCoordinator().catch(err => { if (session.current === epoch) setError(message(err)); });
  }
  return <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
    <Header currentView={view} canManage={role === 'coordinator'} professional={!role || role === 'professional'}
      identity={identity || (role === 'professional' ? 'Profesional' : role ? 'Coordinación' : '')}
      onExit={role ? signOut : undefined}
      onNavigate={next => setView(role === 'professional' ? 'movil' : next)} />
    {role ? <Workspace key={role} role={role} view={role === 'professional' ? 'movil' : view} navigate={setView} /> :
      <CoordinatorAccessView status={authStatus} error={error} isConfigured={api.isSupabaseConfigured} onSignIn={signIn} onSignOut={signOut} />}
  </div>;
}

function Workspace({ role, view, navigate }: { role: Role; view: AppView; navigate: (view: AppView) => void }) {
  const [visits, setVisits] = useState<Visit[]>([]);
  const [id, setId] = useState<string | null>(null);
  const [options, setOptions] = useState<Professional[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [busy, setBusy] = useState(false);
  const [syncError, setSyncError] = useState('');
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);
  const [ready, setReady] = useState(false);
  const locked = useRef(false);
  const mounted = useRef(true);
  const generation = useRef(0);
  const active = visits.find(v => v.id === id) ?? visits.find(v => v.estado === 'por_asignar') ?? visits[0];
  const refresh = useCallback(async () => {
    const version = ++generation.current;
    try {
      const result = await api.loadRemoteVisits();
      if (version === generation.current) { setVisits(result); setReady(true); setSyncError(''); }
    } catch (err) {
      if (version === generation.current) {
        setVisits([]);
        setOptions([]);
        setReady(false);
        setSyncError(message(err));
      }
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    const update = () => { if (!locked.current) void refresh(); };
    const offline = () => {
      generation.current++;
      setReady(false);
      setOptions([]);
      setVisits([]);
      setSyncError('Sin conexión a Supabase. Reconecta para consultar la agenda.');
    };
    if (navigator.onLine) update(); else offline();
    window.addEventListener('focus', update);
    window.addEventListener('online', update);
    window.addEventListener('offline', offline);
    const timer = window.setInterval(update, 30000);
    return () => {
      mounted.current = false;
      generation.current++;
      window.clearInterval(timer);
      window.removeEventListener('focus', update);
      window.removeEventListener('online', update);
      window.removeEventListener('offline', offline);
    };
  }, [refresh]);

  useEffect(() => {
    let current = true;
    setOptions([]);
    if (view !== 'asignar' || !active || active.estado !== 'por_asignar') return;
    setLoadingSlots(true);
    void api.loadSlotOptions(active).then(rows => { if (current) setOptions(rows); })
      .catch(err => { if (current) setError(message(err)); })
      .finally(() => { if (current) setLoadingSlots(false); });
    return () => { current = false; };
  }, [view, active, visits, revision]);

  async function mutate(action: () => Promise<void>) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError('');
    try { await action(); }
    catch (err) { setError(message(err)); }
    finally {
      try { await refresh(); } catch (err) { setError(message(err)); }
      setRevision(r => r + 1);
      locked.current = false;
      setBusy(false);
    }
  }
  function select(target: AppView, visitId: string) { setId(visitId); navigate(target); }
  async function register(data: NewVisitData, assign: boolean) {
    const visit = await api.createServiceRequest(data);
    if (!mounted.current) return;
    generation.current++;
    setVisits(rows => [visit, ...rows.filter(row => row.id !== visit.id)]);
    select(assign ? 'asignar' : 'agenda', visit.id);
  }
  function reserve(visitId: string, prof: Professional, time: string) {
    const visit = visits.find(v => v.id === visitId);
    if (!visit || visit.estado !== 'por_asignar') return;
    void mutate(() => api.reserveRemote(visit, prof, time));
  }
  function respond(visitId: string, accept: boolean) {
    const visit = visits.find(v => v.id === visitId);
    if (visit?.estado !== 'pendiente_aceptacion' || (role === 'coordinator' && visit.professionalHasAccount !== false)) return;
    void mutate(() => api.respondRemote(visit, accept));
  }
  function confirm(visitId: string) {
    const visit = visits.find(v => v.id === visitId);
    if (visit?.estado !== 'aceptada_profesional') return;
    void mutate(() => api.confirmRemote(visit));
  }
  const reload = () => void mutate(async () => {});
  return <>
    {(syncError || error) && <div role="alert" className="p-gutter-md text-light-error">{syncError || error} <button onClick={reload} className="underline">Actualizar</button></div>}
    {!ready && !syncError && !error && <p role="status" className="p-gutter-md">Cargando visitas…</p>}
    {ready && <fieldset disabled={busy} className="min-w-0 border-0 p-0" aria-busy={busy}>
      {view === 'gestion' && role === 'coordinator' && <GestionView onNewRequest={() => navigate('registrar')} />}
      {view === 'agenda' && <AgendaView visits={visits} onRefresh={reload} onGoToRegister={() => navigate('registrar')} onAssignVisit={id => select('asignar', id)} onOpenMobileResponse={id => select('movil', id)} onConfirmTutor={confirm} />}
      {view === 'registrar' && <RegistrarSolicitudView onCancel={() => navigate('agenda')} onSaveVisit={register} />}
      {view === 'asignar' && <AsignarProfesionalView visits={visits} activeVisitId={active?.id ?? null} professionals={options} loading={loadingSlots} onSelectVisit={setId} onReserveSlot={reserve} onGoToAgenda={() => navigate('agenda')} onGoToMobile={() => navigate('movil')} />}
      {view === 'movil' && <RespuestaMovilView visits={visits} professional={role === 'professional'} activeVisitId={id} onSelectVisit={setId} onAcceptVisit={id => respond(id, true)} onRejectVisit={id => respond(id, false)} onGoToAgenda={() => role === 'professional' ? reload() : navigate('agenda')} />}
    </fieldset>}
  </>;
}
