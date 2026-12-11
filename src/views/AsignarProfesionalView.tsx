import React from 'react';
import { PROFESSIONALS } from '../data/seed';
import { Professional, Visit } from '../types';
import { StatusBadge } from '../components/StatusBadge';

interface AsignarProfesionalViewProps {
  visits: Visit[];
  activeVisitId: string | null;
  slotConflict: boolean;
  onSelectVisit: (visitId: string) => void;
  onToggleConflict: () => void;
  onReserveSlot: (visitId: string, prof: Professional, hora: string) => void;
  onGoToAgenda: () => void;
  onGoToMobile: () => void;
}

export const AsignarProfesionalView: React.FC<AsignarProfesionalViewProps> = ({
  visits,
  activeVisitId,
  slotConflict,
  onSelectVisit,
  onToggleConflict,
  onReserveSlot,
  onGoToAgenda,
  onGoToMobile,
}) => {
  const visit =
    visits.find((v) => v.id === activeVisitId) ||
    visits.find((v) => v.estado === 'por_asignar') ||
    visits[0];

  if (!visit) {
    return (
      <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl text-center flex flex-col items-center gap-gutter-md">
          <p className="font-body text-body-md text-light-on-surface-variant">
            No hay solicitudes activas para asignar.
          </p>
          <button
            type="button"
            onClick={onGoToAgenda}
            className="px-gutter-lg py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
          >
            Volver a la agenda
          </button>
        </div>
      </main>
    );
  }

  const unassignedVisits = visits.filter((v) => v.estado === 'por_asignar');

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
      {/* Header row */}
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
            <span className="font-label text-label-md">Volver a la agenda</span>
          </button>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Asignar profesional y equipo
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Compara agenda, sector, habilitación clínica y disponibilidad de equipo antes de reservar el cupo.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleConflict}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-secondary hover:bg-light-secondary-container transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            sync_problem
          </span>
          <span className="font-label text-label-md">
            Simular cupo tomado por otra gestora
          </span>
        </button>
      </div>

      {/* Conflict Alert Banner */}
      {slotConflict && (
        <div
          className="rounded-md bg-status-alert-bg border border-light-secondary px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
          role="alert"
        >
          <div className="flex items-start gap-gutter-md">
            <span className="material-symbols-outlined text-status-alert-fg shrink-0" aria-hidden="true">
              warning
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-title text-title-md text-status-alert-fg">
                Otra gestora acaba de tomar el cupo de las 10:30 con Dra. Camila Rojas
              </p>
              <p className="font-body text-body-sm text-status-alert-fg">
                Conservamos la solicitud de {visit.mascota} intacta. Selecciona una de las alternativas disponibles abajo (11:30 con Dra. Camila Rojas o 11:00 con Dr. Felipe Gómez).
              </p>
            </div>
          </div>
          <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest text-status-alert-fg font-label text-label-md whitespace-nowrap">
            Solicitud conservada
          </span>
        </div>
      )}

      {/* Reserved Confirmation Banner */}
      {visit.estado === 'pendiente_aceptacion' && (
        <div
          className="rounded-md bg-status-pending-bg border border-light-outline-variant px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md"
          role="status"
        >
          <div className="flex items-start gap-gutter-md">
            <span className="material-symbols-outlined text-status-pending-fg shrink-0" aria-hidden="true">
              schedule
            </span>
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-title text-title-md text-status-pending-fg">
                Cupo reservado ({visit.horaCupo}) · Pendiente de aceptación
              </p>
              <p className="font-body text-body-sm text-status-pending-fg">
                Asignado a {visit.profesional} con {visit.equipo}. Ya puedes simular la respuesta en la vista móvil.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-gutter-sm">
            <button
              type="button"
              onClick={onGoToAgenda}
              className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer"
            >
              Ir a la agenda
            </button>
            <button
              type="button"
              onClick={onGoToMobile}
              className="px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container whitespace-nowrap cursor-pointer"
            >
              Abrir respuesta móvil
            </button>
          </div>
        </div>
      )}

      {/* 12-col Layout: Request Summary (4 cols) + Professional Comparison (8 cols) */}
      <div className="grid grid-cols-12 gap-gutter-xl items-start">
        {/* Left: Request Summary */}
        <aside className="col-span-12 lg:col-span-4 flex flex-col gap-gutter-md">
          <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Solicitud activa
              </span>
              <StatusBadge estado={visit.estado} />
            </div>

            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                {visit.mascota} · {visit.servicio}
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {visit.especie}
              </p>
            </div>

            <dl className="flex flex-col gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant">
              <div className="flex justify-between gap-gutter-sm">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Tutora
                </dt>
                <dd className="font-label text-label-md text-light-on-surface">
                  {visit.tutor}
                </dd>
              </div>
              <div className="flex justify-between gap-gutter-sm">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Sector
                </dt>
                <dd className="font-label text-label-md text-light-on-surface">
                  {visit.sector}
                </dd>
              </div>
              <div className="flex justify-between gap-gutter-sm">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Domicilio
                </dt>
                <dd className="font-body text-body-sm text-light-on-surface text-right">
                  {visit.domicilio}
                </dd>
              </div>
              <div className="flex justify-between gap-gutter-sm">
                <dt className="font-body text-body-sm text-light-on-surface-variant">
                  Franja tentativa
                </dt>
                <dd className="font-mono text-mono-md text-light-on-surface tabular-nums">
                  {visit.franja}
                </dd>
              </div>
            </dl>

            {visit.requiereEcografo && (
              <div className="rounded-md bg-light-secondary-container p-gutter-md flex items-center gap-gutter-sm">
                <span
                  className="material-symbols-outlined text-light-on-secondary-container shrink-0"
                  aria-hidden="true"
                >
                  medical_services
                </span>
                <span className="font-label text-label-md text-light-on-secondary-container">
                  Exige ecógrafo portátil
                </span>
              </div>
            )}
          </div>

          {unassignedVisits.length > 1 && (
            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-md flex flex-col gap-gutter-sm">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Cambiar solicitud por asignar ({unassignedVisits.length})
              </span>
              <div className="flex flex-col gap-gutter-xs">
                {unassignedVisits.map((uv) => {
                  const isCurrent = uv.id === visit.id;
                  return (
                    <button
                      key={uv.id}
                      type="button"
                      onClick={() => onSelectVisit(uv.id)}
                      className={
                        isCurrent
                          ? 'text-left px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-primary font-label text-label-md text-light-primary cursor-pointer'
                          : 'text-left px-gutter-md py-gutter-sm rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm text-light-on-surface hover:bg-light-surface-container cursor-pointer'
                      }
                    >
                      {uv.mascota} · {uv.servicio} ({uv.sector})
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </aside>

        {/* Right: Professionals Comparison */}
        <section className="col-span-12 lg:col-span-8 flex flex-col gap-gutter-md">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Profesionales disponibles para comparar
          </h2>

          <div className="flex flex-col gap-gutter-md">
            {PROFESSIONALS.map((p) => {
              const cumpleEquipo = !visit.requiereEcografo || p.tieneEcografo;
              const mismoSector = p.sectorBase === visit.sector;
              const isCamilaTaken = slotConflict && p.id === 'camila-rojas';

              return (
                <article
                  key={p.id}
                  className={`bg-light-surface-container-lowest border ${
                    mismoSector && cumpleEquipo
                      ? 'border-light-primary'
                      : 'border-light-outline-variant'
                  } rounded-md p-gutter-lg flex flex-col gap-gutter-md`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs">
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <h3 className="font-title text-title-md text-light-on-surface">
                          {p.nombre}
                        </h3>
                        {mismoSector ? (
                          <span className="px-gutter-sm py-gutter-xs rounded-full bg-status-confirmed-bg text-status-confirmed-fg font-label text-label-md">
                            Mismo sector
                          </span>
                        ) : (
                          <span className="px-gutter-sm py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-md">
                            Otro sector ({p.sectorBase})
                          </span>
                        )}
                      </div>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {p.rol}
                      </p>
                    </div>
                    <span
                      className={`font-label text-label-md ${
                        cumpleEquipo ? 'text-status-confirmed-fg' : 'text-light-error'
                      }`}
                    >
                      {p.equipo}
                    </span>
                  </div>

                  <div className="flex flex-wrap gap-gutter-sm">
                    {p.habilitaciones.map((h) => (
                      <span
                        key={h}
                        className="px-gutter-sm py-gutter-xs rounded bg-light-surface-container-low text-light-on-surface font-label text-label-md"
                      >
                        {h}
                      </span>
                    ))}
                  </div>

                  <footer className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      Agenda disponible hoy
                    </span>

                    {!cumpleEquipo ? (
                      <span className="font-body text-body-sm text-light-error">
                        No habilitado para ecografía (sin ecógrafo portátil)
                      </span>
                    ) : isCamilaTaken ? (
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <span className="px-gutter-md py-gutter-xs rounded bg-status-alert-bg text-status-alert-fg font-mono text-mono-md line-through tabular-nums">
                          {p.cupoPrincipal} Tomado
                        </span>
                        <button
                          type="button"
                          onClick={() => onReserveSlot(visit.id, p, p.cupoAlternativo)}
                          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 whitespace-nowrap cursor-pointer"
                        >
                          <span className="font-label text-label-md">
                            Reservar alternativa {p.cupoAlternativo}
                          </span>
                        </button>
                      </div>
                    ) : (
                      <div className="flex flex-wrap items-center gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => onReserveSlot(visit.id, p, p.cupoPrincipal)}
                          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 whitespace-nowrap cursor-pointer"
                        >
                          <span className="font-label text-label-md">
                            Reservar cupo {p.cupoPrincipal}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onReserveSlot(visit.id, p, p.cupoAlternativo)}
                          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 whitespace-nowrap cursor-pointer"
                        >
                          <span className="font-label text-label-md">
                            Alternativa {p.cupoAlternativo}
                          </span>
                        </button>
                      </div>
                    )}
                  </footer>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
};
