import React, { useMemo, useState } from 'react';
import { searchCases } from '../data/visitas';
import { Visit, VisitStatus } from '../types';
import { TutorCalls } from '../components/TutorCalls';
import { StatusBadge } from '../components/StatusBadge';

interface AgendaViewProps {
  visits: Visit[];
  onRefresh: () => void;
  onGoToRegister: () => void;
  onAssignVisit: (visitId: string) => void;
  onOpenMobileResponse: (visitId: string) => void;
  onConfirmTutor: (visitId: string) => void;
}

export const AgendaView: React.FC<AgendaViewProps> = ({
  visits,
  onRefresh,
  onGoToRegister,
  onAssignVisit,
  onOpenMobileResponse,
  onConfirmTutor,
}) => {
  const [currentSector, setCurrentSector] = useState<string>('Todos');
  const [currentStatus, setCurrentStatus] = useState<'Todos' | VisitStatus>('Todos');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  const [date, setDate] = useState('');
  const datedVisits = useMemo(() => date ? visits.filter(v => v.fechaISO === date) : visits, [date, visits]);

  const unassigned = useMemo(
    () => datedVisits.filter((v) => v.estado === 'por_asignar'),
    [datedVisits],
  );
  const pending = useMemo(
    () =>
      datedVisits.filter(
        (v) => v.estado === 'pendiente_aceptacion' || v.estado === 'aceptada_profesional',
      ),
    [datedVisits],
  );
  const confirmed = useMemo(
    () => datedVisits.filter((v) => v.estado === 'confirmada'),
    [datedVisits],
  );

  const filteredAgenda = useMemo(
    () =>
      datedVisits.filter((v) => {
        const sectorOk = currentSector === 'Todos' || v.sector === currentSector;
        const statusOk = currentStatus === 'Todos' || v.estado === currentStatus;
        return sectorOk && statusOk;
      }),
    [datedVisits, currentSector, currentStatus],
  );

  const filteredInbox = useMemo(
    () =>
      unassigned.filter(
        (v) => currentSector === 'Todos' || v.sector === currentSector,
      ),
    [unassigned, currentSector],
  );

  const searchMatches = useMemo(
    () => searchCases(visits, searchQuery),
    [visits, searchQuery],
  );

  const selectedCase = useMemo(
    () => (selectedCaseId ? visits.find((v) => v.id === selectedCaseId) ?? null : null),
    [visits, selectedCaseId],
  );

  const hasQuery = searchQuery.trim().length > 0;

  const clearSearch = () => {
    setSearchQuery('');
    setSelectedCaseId(null);
  };

  const renderActionButton = (v: Visit) => {
    if (v.estado === 'por_asignar') {
      return (
        <button
          type="button"
          onClick={() => onAssignVisit(v.id)}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="font-label text-label-md">Asignar profesional</span>
        </button>
      );
    }
    if (v.estado === 'pendiente_aceptacion') {
      return (
        <button
          type="button"
          onClick={() => onOpenMobileResponse(v.id)}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary hover:bg-light-surface-container-low transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            smartphone
          </span>
          <span className="font-label text-label-md">{v.professionalHasAccount === false ? 'Registrar respuesta' : 'Ver respuesta móvil'}</span>
        </button>
      );
    }
    if (v.estado === 'aceptada_profesional') {
      return (
        <button
          type="button"
          onClick={() => onConfirmTutor(v.id)}
          className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-body-md" aria-hidden="true">
            verified
          </span>
          <span className="font-label text-label-md">Registrar confirmación al tutor</span>
        </button>
      );
    }
    return (
      <span className="font-body text-body-sm text-status-confirmed-fg whitespace-nowrap">
        Confirmación registrada
      </span>
    );
  };

  return (
    <main className="flex-1 max-w-7xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
      {/* Page Title & Primary Action */}
      <section className="flex flex-wrap items-center justify-between gap-gutter-lg">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Agenda de coordinación
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Visitas domiciliarias para perros y gatos. Monitorea aceptaciones y confirma al tutor.
          </p>
        </div>
        <div className="flex items-center gap-gutter-md">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:bg-light-surface-container-low transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              restart_alt
            </span>
            <span className="font-label text-label-md">Actualizar agenda</span>
          </button>
          <button
            type="button"
            onClick={onGoToRegister}
            className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              add
            </span>
            <span className="font-label text-label-lg">Nueva solicitud</span>
          </button>
        </div>
      </section>

      <div className="flex flex-wrap gap-gutter-md items-center">
        <label className="font-label">Fecha de la agenda
          <input type="date" value={date} onChange={e => setDate(e.target.value)}
            className="ml-2 rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-sm py-gutter-xs" />
        </label>
        {date && <button type="button" className="text-light-primary underline" onClick={() => setDate('')}>Ver todas las fechas</button>}
      </div>

      {/* Buscar casos */}
      <section
        aria-label="Buscar casos"
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
          <label htmlFor="case-search-input" className="flex-1 flex flex-col gap-gutter-xs">
            <span className="font-label text-label-lg text-light-on-surface">
              Buscar casos
            </span>
            <div className="relative flex items-center">
              <span
                className="material-symbols-outlined absolute left-gutter-md text-light-on-surface-variant text-title-md pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                id="case-search-input"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSelectedCaseId(null);
                }}
                placeholder="Folio, nombre de mascota o tutor, o cédula exacta"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface placeholder:text-light-on-surface-variant focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
          </label>
          {(hasQuery || selectedCase) && (
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={clearSearch}
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  close
                </span>
                <span className="font-label text-label-md">Limpiar</span>
              </button>
            </div>
          )}
        </div>

        {/* Case Detail Panel */}
        {selectedCase && (
          <div className="flex flex-col gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center justify-between gap-gutter-md">
              <button
                type="button"
                onClick={() => setSelectedCaseId(null)}
                className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline cursor-pointer"
              >
                <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                  arrow_back
                </span>
                <span className="font-label text-label-md">Volver a resultados</span>
              </button>
              <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                ID: {selectedCase.id}
              </span>
            </div>

            <div className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md">
              <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                <div>
                  <h3 className="font-headline text-headline-md text-light-on-surface">
                    {selectedCase.mascota} · {selectedCase.servicio}
                  </h3>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {selectedCase.especie} · Fecha: {selectedCase.fecha || 'Sin fecha'}
                  </p>
                </div>
                <StatusBadge estado={selectedCase.estado} />
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md pt-gutter-sm border-t border-light-outline-variant">
                <div>
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Tutor y cédula
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {selectedCase.tutor} ·{' '}
                    <span className="font-mono text-mono-md tabular-nums">
                      CC {selectedCase.cedula || 'Sin registro'}
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Contacto y domicilio
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {selectedCase.telefono} · {selectedCase.domicilio} ({selectedCase.sector})
                  </dd>
                </div>
                <div>
                  <dt className="font-label text-label-md text-light-on-surface-variant">
                    Franja y profesional
                  </dt>
                  <dd className="font-body text-body-md text-light-on-surface">
                    {selectedCase.horaCupo || selectedCase.franja} ·{' '}
                    {selectedCase.profesional
                      ? `${selectedCase.profesional} (${selectedCase.equipo})`
                      : 'Sin profesional asignado'}
                  </dd>
                </div>
              </dl>

              <div className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  {selectedCase.nota || ''}
                </p>
                {renderActionButton(selectedCase)}
              </div>
              {selectedCase.responseSource === 'coordinator' && <p className="text-body-sm">
                Respuesta del veterinario registrada por {selectedCase.responseActor || 'coordinación'}.
              </p>}
              <TutorCalls key={selectedCase.id} visit={selectedCase} />
            </div>
          </div>
        )}

        {/* Search Results Panel */}
        {!selectedCase && hasQuery && (
          <div className="flex flex-col gap-gutter-md pt-gutter-md border-t border-light-outline-variant">
            <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
              <span className="font-label text-label-md text-light-primary">
                {searchMatches.length === 0
                  ? `Sin coincidencias para «${searchQuery.trim()}»`
                  : `${searchMatches.length} ${
                      searchMatches.length === 1 ? 'caso encontrado' : 'casos encontrados'
                    } para «${searchQuery.trim()}»`}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Incluye solicitudes nuevas, previas e historial
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md items-stretch">
              {searchMatches.length === 0 ? (
                <div className="md:col-span-2 bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
                  <div className="flex items-center gap-gutter-md">
                    <span
                      className="material-symbols-outlined text-light-on-surface-variant"
                      aria-hidden="true"
                    >
                      search_off
                    </span>
                    <div>
                      <p className="font-title text-title-md text-light-on-surface">
                        No encontramos casos que coincidan
                      </p>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        Verifica el folio, el nombre o la cédula del tutor.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={clearSearch}
                    className="px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-primary font-label text-label-md hover:bg-light-surface-container-low cursor-pointer"
                  >
                    Limpiar búsqueda
                  </button>
                </div>
              ) : (
                searchMatches.map((v) => (
                  <article
                    key={v.id}
                    className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-md flex flex-col justify-between gap-gutter-sm"
                  >
                    <div className="flex items-start justify-between gap-gutter-sm">
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <h3 className="font-title text-title-md text-light-on-surface">
                            {v.mascota} · {v.servicio}
                          </h3>
                          <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums">
                            {v.id}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Tutor: <strong>{v.tutor}</strong> · CC{' '}
                          <span className="font-mono tabular-nums">{v.cedula || 'N/A'}</span>
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Fecha: {v.fecha || 'Sin fecha'} · {v.sector} (
                          {v.horaCupo || v.franja})
                        </p>
                      </div>
                      <StatusBadge estado={v.estado} />
                    </div>
                    <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
                      <span className="font-body text-body-sm text-light-on-surface-variant">
                        {v.especie}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedCaseId(v.id)}
                        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 cursor-pointer"
                      >
                        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
                          visibility
                        </span>
                        <span className="font-label text-label-md">Ver caso</span>
                      </button>
                    </footer>
                  </article>
                ))
              )}
            </div>
          </div>
        )}
      </section>

      {/* Summary Metrics Row */}
      <section
        aria-label="Resumen operativo"
        className="grid grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch"
      >
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Solicitudes registradas
          </span>
          <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
            {datedVisits.length}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Por asignar
          </span>
          <span className="font-headline text-headline-lg text-light-secondary tabular-nums">
            {unassigned.length}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Pendientes de confirmación
          </span>
          <span className="font-headline text-headline-lg text-status-pending-fg tabular-nums">
            {pending.length}
          </span>
        </div>
        <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-xs">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Citas confirmadas
          </span>
          <span className="font-headline text-headline-lg text-status-confirmed-fg tabular-nums">
            {confirmed.length}
          </span>
        </div>
      </section>

      {/* Filters Bar */}
      <section
        aria-label="Filtros por sector y estado"
        className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-lg"
      >
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <span className="font-label text-label-md text-light-on-surface-variant mr-gutter-xs">
            Sector:
          </span>
          {['Todos', ...new Set(visits.map(v => v.sector))].map((sector) => {
            const active = currentSector === sector;
            return (
              <button
                key={sector}
                type="button"
                onClick={() => setCurrentSector(sector)}
                className={
                  active
                    ? 'px-gutter-md py-gutter-xs rounded-full bg-light-primary text-light-on-primary font-label text-label-md whitespace-nowrap shrink-0 cursor-pointer'
                    : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container whitespace-nowrap shrink-0 cursor-pointer'
                }
              >
                {sector}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-gutter-sm">
          <label
            htmlFor="status-filter"
            className="font-label text-label-md text-light-on-surface-variant"
          >
            Estado:
          </label>
          <select
            id="status-filter"
            value={currentStatus}
            onChange={(e) => setCurrentStatus(e.target.value as 'Todos' | VisitStatus)}
            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-xs font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          >
            <option value="Todos">Todos los estados</option>
            <option value="por_asignar">Por asignar</option>
            <option value="pendiente_aceptacion">Pendiente de aceptación</option>
            <option value="aceptada_profesional">Aceptada por profesional</option>
            <option value="confirmada">Cita confirmada</option>
          </select>
        </div>
      </section>

      {/* Main 12-col Split: Agenda de visitas (8 cols) + Bandeja por asignar (4 cols) */}
      <div className="grid grid-cols-12 gap-gutter-xl items-start">
        {/* Left: Agenda de visitas */}
        <section className="col-span-12 lg:col-span-8 flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Agenda de visitas
            </h2>
            <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Mostrando {filteredAgenda.length} visitas
            </span>
          </div>

          <div className="flex flex-col gap-gutter-md">
            {filteredAgenda.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-xl text-center">
                <p className="font-body text-body-md text-light-on-surface-variant">
                  No hay visitas que coincidan con los filtros seleccionados.
                </p>
              </div>
            ) : (
              filteredAgenda.map((v) => (
                <article
                  key={v.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg flex flex-col gap-gutter-md"
                >
                  <div className="flex flex-wrap items-start justify-between gap-gutter-md">
                    <div className="flex items-start gap-gutter-md">
                      <div className="px-gutter-md py-gutter-sm rounded bg-light-surface-container-low text-center min-w-20 shrink-0">
                        <span className="font-mono text-mono-md text-light-on-surface tabular-nums block">
                          {v.horaCupo || v.franja}
                        </span>
                        <span className="font-label text-label-md text-light-on-surface-variant block">
                          {v.horaCupo ? 'Cupo' : 'Tentativa'}
                        </span>
                      </div>
                      <div className="flex flex-col gap-gutter-xs">
                        <div className="flex flex-wrap items-center gap-gutter-sm">
                          <h3 className="font-title text-title-md text-light-on-surface">
                            {v.mascota} · {v.servicio}
                          </h3>
                          <span className="px-gutter-sm py-gutter-xs rounded bg-light-surface-variant text-light-on-surface-variant font-label text-label-md">
                            {v.sector}
                          </span>
                        </div>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          Tutor: {v.tutor} (CC {v.cedula || 'N/A'} · {v.telefono}) · {v.domicilio}
                        </p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {v.profesional
                            ? `Profesional: ${v.profesional} · ${v.equipo}`
                            : v.nota}
                        </p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-gutter-sm">
                      <StatusBadge estado={v.estado} />
                    </div>
                  </div>
                  <footer className="pt-gutter-sm border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-sm">
                    <span className="font-body text-body-sm text-light-on-surface-variant">
                      {v.fecha} · {v.especie}
                      {v.requiereEcografo ? ' · Requiere ecógrafo portátil' : ''}
                    </span>
                    <div className="flex items-center gap-gutter-sm">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCaseId(v.id);
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-sm rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-120 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <span className="font-label text-label-md">Ver caso</span>
                      </button>
                      {renderActionButton(v)}
                    </div>
                  </footer>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Right: Bandeja por asignar */}
        <aside className="col-span-12 lg:col-span-4 bg-light-surface-container-low border border-light-outline-variant rounded-lg p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-gutter-sm">
              <h2 className="font-headline text-headline-sm text-light-on-surface">
                Bandeja por asignar
              </h2>
              <span
                role="status"
                className="inline-flex items-center justify-center min-w-6 h-6 px-gutter-sm rounded-full bg-light-secondary text-light-on-secondary"
              >
                <span className="font-label text-label-md tabular-nums">
                  {unassigned.length}
                </span>
              </span>
            </div>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Solicitudes nuevas o devueltas tras rechazo del profesional.
          </p>

          <div className="flex flex-col gap-gutter-md">
            {filteredInbox.length === 0 ? (
              <div className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-lg">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No hay solicitudes pendientes en esta vista.
                </p>
              </div>
            ) : (
              filteredInbox.map((v) => (
                <article
                  key={v.id}
                  className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-gutter-md flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-start justify-between gap-gutter-sm">
                    <div>
                      <h3 className="font-title text-title-md text-light-on-surface">
                        {v.mascota} · {v.servicio}
                      </h3>
                      <p className="font-body text-body-sm text-light-on-surface-variant">
                        {v.tutor} · {v.sector}
                      </p>
                    </div>
                    <span className="font-mono text-mono-md text-light-on-surface-variant tabular-nums shrink-0">
                      {v.franja}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {v.domicilio}
                  </p>
                  <footer className="pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-gutter-sm">
                    <span className="font-label text-label-md text-light-secondary">
                      {v.requiereEcografo ? 'Ecógrafo portátil' : 'Equipo estándar'}
                    </span>
                    <button
                      type="button"
                      onClick={() => onAssignVisit(v.id)}
                      className="inline-flex items-center justify-center px-gutter-md py-gutter-xs rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 cursor-pointer"
                    >
                      <span className="font-label text-label-md">Asignar</span>
                    </button>
                  </footer>
                </article>
              ))
            )}
          </div>
        </aside>
      </div>
    </main>
  );
};
