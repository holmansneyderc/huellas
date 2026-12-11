import { useEffect, useState } from 'react';
import { Header } from './components/Header';
import { createInitialState, loadState, saveState } from './data/seed';
import { AppState, AppView, Professional, Visit } from './types';
import { AgendaView } from './views/AgendaView';
import { AsignarProfesionalView } from './views/AsignarProfesionalView';
import { RegistrarSolicitudView } from './views/RegistrarSolicitudView';
import { RespuestaMovilView } from './views/RespuestaMovilView';

const PAGE_TITLES: Record<AppView, string> = {
  agenda: 'Agenda de coordinación — Huella en Casa',
  registrar: 'Registrar solicitud — Huella en Casa',
  asignar: 'Asignar profesional — Huella en Casa',
  movil: 'Vista móvil — Huella en Casa',
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [currentView, setCurrentView] = useState<AppView>('agenda');

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    document.title = PAGE_TITLES[currentView];
  }, [currentView]);

  const handleResetDemo = () => {
    setState(createInitialState());
  };

  const handleAssignVisit = (visitId: string) => {
    setState((prev) => ({
      ...prev,
      activeVisitId: visitId,
      slotConflict: false,
    }));
    setCurrentView('asignar');
  };

  const handleOpenMobileResponse = (visitId: string) => {
    setState((prev) => ({
      ...prev,
      activeVisitId: visitId,
    }));
    setCurrentView('movil');
  };

  const handleConfirmTutor = (visitId: string) => {
    setState((prev) => ({
      ...prev,
      visits: prev.visits.map((v) =>
        v.id === visitId
          ? {
              ...v,
              estado: 'confirmada',
              nota: 'Confirmación enviada al tutor por WhatsApp.',
            }
          : v,
      ),
    }));
  };

  const handleSaveNewVisit = (
    visitData: Omit<
      Visit,
      'id' | 'fecha' | 'horaCupo' | 'profesional' | 'equipo' | 'estado' | 'nota'
    >,
    goToAssign: boolean,
  ) => {
    const nextNum = String(115 + state.visits.length).padStart(4, '0');
    const nuevaSolicitud: Visit = {
      id: `HC-2026-${nextNum}`,
      fecha: '10 dic 2026',
      ...visitData,
      horaCupo: null,
      profesional: null,
      equipo: null,
      estado: 'por_asignar',
      nota: 'Solicitud recién registrada.',
    };

    setState((prev) => ({
      ...prev,
      visits: [nuevaSolicitud, ...prev.visits],
      activeVisitId: nuevaSolicitud.id,
      slotConflict: false,
    }));

    setCurrentView(goToAssign ? 'asignar' : 'agenda');
  };

  const handleSelectActiveVisit = (visitId: string) => {
    setState((prev) => ({
      ...prev,
      activeVisitId: visitId,
    }));
  };

  const handleToggleConflict = () => {
    setState((prev) => ({
      ...prev,
      slotConflict: !prev.slotConflict,
    }));
  };

  const handleReserveSlot = (visitId: string, prof: Professional, hora: string) => {
    setState((prev) => ({
      ...prev,
      slotConflict: false,
      visits: prev.visits.map((v) =>
        v.id === visitId
          ? {
              ...v,
              profesional: prof.nombre,
              equipo: prof.equipo,
              horaCupo: hora,
              estado: 'pendiente_aceptacion',
              nota: 'Cupo reservado; pendiente de aceptación del profesional.',
            }
          : v,
      ),
    }));
  };

  const handleAcceptMobileVisit = (visitId: string) => {
    setState((prev) => ({
      ...prev,
      visits: prev.visits.map((v) =>
        v.id === visitId
          ? {
              ...v,
              estado: 'aceptada_profesional',
              nota: 'Profesional aceptó. Pendiente confirmar al tutor.',
            }
          : v,
      ),
    }));
  };

  const handleRejectMobileVisit = (visitId: string) => {
    setState((prev) => ({
      ...prev,
      visits: prev.visits.map((v) =>
        v.id === visitId
          ? {
              ...v,
              profesional: null,
              equipo: null,
              horaCupo: null,
              estado: 'por_asignar',
              nota: 'Devuelta a bandeja tras rechazo del profesional.',
            }
          : v,
      ),
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-light-surface text-light-on-surface font-body">
      <Header currentView={currentView} onNavigate={setCurrentView} />

      {currentView === 'agenda' && (
        <AgendaView
          visits={state.visits}
          onResetDemo={handleResetDemo}
          onGoToRegister={() => setCurrentView('registrar')}
          onAssignVisit={handleAssignVisit}
          onOpenMobileResponse={handleOpenMobileResponse}
          onConfirmTutor={handleConfirmTutor}
        />
      )}

      {currentView === 'registrar' && (
        <RegistrarSolicitudView
          onCancel={() => setCurrentView('agenda')}
          onSaveVisit={handleSaveNewVisit}
        />
      )}

      {currentView === 'asignar' && (
        <AsignarProfesionalView
          visits={state.visits}
          activeVisitId={state.activeVisitId}
          slotConflict={state.slotConflict}
          onSelectVisit={handleSelectActiveVisit}
          onToggleConflict={handleToggleConflict}
          onReserveSlot={handleReserveSlot}
          onGoToAgenda={() => setCurrentView('agenda')}
          onGoToMobile={() => setCurrentView('movil')}
        />
      )}

      {currentView === 'movil' && (
        <RespuestaMovilView
          visits={state.visits}
          activeVisitId={state.activeVisitId}
          onSelectVisit={handleSelectActiveVisit}
          onAcceptVisit={handleAcceptMobileVisit}
          onRejectVisit={handleRejectMobileVisit}
          onGoToAgenda={() => setCurrentView('agenda')}
        />
      )}
    </div>
  );
}
