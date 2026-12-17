import React from 'react';
import { Visit } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface RespuestaMovilViewProps {
  visits: Visit[];
  professional: boolean;
  activeVisitId: string | null;
  onSelectVisit: (visitId: string) => void;
  onAcceptVisit: (visitId: string) => void;
  onRejectVisit: (visitId: string) => void;
  onGoToAgenda: () => void;
}

export const RespuestaMovilView: React.FC<RespuestaMovilViewProps> = ({
  visits,
  professional,
  activeVisitId,
  onSelectVisit,
  onAcceptVisit,
  onRejectVisit,
  onGoToAgenda,
}) => {
  const pendingVisits = visits.filter((v) => v.estado === 'pendiente_aceptacion');
  const assignedVisits = visits.filter((v) => v.profesional !== null);

  const selectedVisit =
    visits.find((v) => v.id === activeVisitId && v.profesional !== null) ||
    pendingVisits[0] ||
    assignedVisits[0] ||
    null;

  return (
    <main className="flex-1 max-w-5xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <button
            type="button"
            onClick={onGoToAgenda}
            className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline w-fit cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_back
            </span>
            <span className="font-label text-label-md">{professional ? 'Actualizar visitas' : 'Volver a la agenda'}</span>
          </button>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Vista móvil del profesional
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Consulta las visitas asignadas y su estado.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-xl items-start">
        {/* Selector de visitas asignadas */}
        <section className="min-w-0 md:col-span-5 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-sm text-light-on-surface">
              Visitas asignadas
            </h2>
            <span className="font-label text-label-md text-light-on-surface-variant tabular-nums">
              {pendingVisits.length} por responder
            </span>
          </div>

          {assignedVisits.length === 0 ? (
            <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg">
              <p className="font-body text-body-sm text-light-on-surface-variant">
                No hay visitas asignadas todavía.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {assignedVisits.map((v) => {
                const isSelected = selectedVisit?.id === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => onSelectVisit(v.id)}
                    className={`text-left rounded-md p-gutter-md border transition-colors duration-120 flex flex-col gap-gutter-xs cursor-pointer ${
                      isSelected
                        ? 'bg-light-surface-container-lowest border-light-primary'
                        : 'bg-light-surface-container-low border-light-outline-variant hover:bg-light-surface-container-lowest'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span className="font-title text-title-md text-light-on-surface">
                        {v.mascota} · {v.servicio}
                      </span>
                      <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                        {v.horaCupo || v.franja}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {v.profesional}
                      </span>
                      <StatusBadge estado={v.estado} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Simulador de pantalla móvil */}
        <section className="min-w-0 md:col-span-7 flex justify-center">
          <div className="w-full max-w-md bg-light-surface-container-lowest border border-light-outline-variant rounded-xl overflow-hidden">
            {/* Mobile App Top Bar */}
            <div className="bg-brand-petrol text-light-on-primary px-gutter-lg py-gutter-md flex items-center justify-between">
              <div className="flex items-center gap-gutter-sm">
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  pets
                </span>
                <div className="flex flex-col">
                  <span className="font-headline text-title-md">Huella en Casa</span>
                  <span className="font-body text-label-sm opacity-90">
                    {selectedVisit?.profesional || 'App Profesional'}
                  </span>
                </div>
              </div>
              <span className="font-mono text-label-md tabular-nums">{selectedVisit?.fecha}</span>
            </div>

            {!selectedVisit ? (
              <div className="p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
                <span
                  className="material-symbols-outlined text-headline-lg text-light-on-surface-variant"
                  aria-hidden="true"
                >
                  notifications_off
                </span>
                <p className="font-body text-body-md text-light-on-surface-variant">
                  Sin solicitudes asignadas para mostrar en el dispositivo móvil.
                </p>
              </div>
            ) : (
              <div className="p-gutter-lg flex flex-col gap-gutter-lg">
                <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                    {selectedVisit.id}
                  </span>
                  <StatusBadge estado={selectedVisit.estado} />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    {selectedVisit.mascota} · {selectedVisit.servicio}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selectedVisit.especie}
                  </p>
                </div>

                <dl className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm">
                  <div className="flex justify-between gap-gutter-sm">
                    <dt className="font-body text-body-sm text-light-on-surface-variant">
                      Cupo reservado
                    </dt>
                    <dd className="font-mono text-mono-md text-light-on-surface tabular-nums">
                      {selectedVisit.horaCupo || selectedVisit.franja}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-gutter-sm">
                    <dt className="font-body text-body-sm text-light-on-surface-variant">
                      Sector
                    </dt>
                    <dd className="font-label text-label-md text-light-on-surface">
                      {selectedVisit.sector}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-gutter-sm">
                    <dt className="font-body text-body-sm text-light-on-surface-variant">
                      Dirección
                    </dt>
                    <dd className="font-body text-body-sm text-light-on-surface text-right">
                      {selectedVisit.domicilio}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-gutter-sm">
                    <dt className="font-body text-body-sm text-light-on-surface-variant">
                      Tutor
                    </dt>
                    <dd className="font-body text-body-sm text-light-on-surface text-right">
                      {selectedVisit.tutor} · {selectedVisit.telefono}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-gutter-sm">
                    <dt className="font-body text-body-sm text-light-on-surface-variant">
                      Equipo
                    </dt>
                    <dd className="font-label text-label-md text-light-on-surface text-right">
                      {selectedVisit.equipo}
                    </dd>
                  </div>
                </dl>

                {selectedVisit.nota && (
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selectedVisit.nota}
                  </p>
                )}

                {selectedVisit.estado === 'pendiente_aceptacion' && (professional || selectedVisit.professionalHasAccount === false) ? (
                  <div className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
                    {!professional && <p className="text-body-sm">Registra la respuesta que te comunicó el veterinario.</p>}
                    <button
                      type="button"
                      onClick={() => onAcceptVisit(selectedVisit.id)}
                      className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 font-label text-label-lg cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        thumb_up
                      </span>
                      <span>Aceptar visita</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRejectVisit(selectedVisit.id)}
                      className="w-full inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-secondary hover:bg-light-secondary-container transition-colors duration-120 font-label text-label-lg cursor-pointer"
                    >
                      <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                        undo
                      </span>
                      <span>Rechazar y devolver a bandeja</span>
                    </button>
                  </div>
                ) : (
                  <div className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-md">
                    <span className="font-body text-body-sm text-status-confirmed-fg">
                      {selectedVisit.estado === 'aceptada_profesional'
                        ? 'Respuesta enviada a coordinación.'
                        : selectedVisit.estado === 'confirmada' ? 'Visita confirmada con el tutor.' : 'Pendiente de respuesta del profesional.'}
                    </span>
                    <button
                      type="button"
                      onClick={onGoToAgenda}
                      className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container cursor-pointer"
                    >
                      {professional ? 'Actualizar visitas' : 'Ver en agenda'}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </main>
  );
};
