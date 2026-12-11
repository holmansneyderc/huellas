import React, { useState } from 'react';
import {
  FORM_SECTORS,
  SERVICE_OPTIONS,
  SPECIES_OPTIONS,
  TIME_SLOTS,
  normalizeCedula,
} from '../data/seed';
import { Visit } from '../types';

interface RegistrarSolicitudViewProps {
  onCancel: () => void;
  onSaveVisit: (visitData: Omit<Visit, 'id' | 'fecha' | 'horaCupo' | 'profesional' | 'equipo' | 'estado' | 'nota'>, goToAssign: boolean) => void;
}

export const RegistrarSolicitudView: React.FC<RegistrarSolicitudViewProps> = ({
  onCancel,
  onSaveVisit,
}) => {
  const [tutor, setTutor] = useState('Laura Méndez');
  const [cedula, setCedula] = useState('1000000001');
  const [telefono, setTelefono] = useState('310 482 1940');
  const [mascota, setMascota] = useState('Luna');
  const [especie, setEspecie] = useState('Gata · Mestiza');
  const [servicio, setServicio] = useState('Ecografía abdominal');
  const [domicilio, setDomicilio] = useState('Cra. 11 # 64-28, Apto 402');
  const [sector, setSector] = useState('Sector Chapinero');
  const [franja, setFranja] = useState('10:00–12:00');
  const [activePreset, setActivePreset] = useState<'luna' | 'consulta'>('luna');

  const isEcografia = servicio.toLowerCase().includes('ecografía');

  const applyPresetLuna = () => {
    setActivePreset('luna');
    setTutor('Laura Méndez');
    setCedula('1000000001');
    setTelefono('310 482 1940');
    setMascota('Luna');
    setEspecie('Gata · Mestiza');
    setServicio('Ecografía abdominal');
    setDomicilio('Cra. 11 # 64-28, Apto 402');
    setSector('Sector Chapinero');
    setFranja('10:00–12:00');
  };

  const applyPresetConsulta = () => {
    setActivePreset('consulta');
    setTutor('Carlos Mejía');
    setCedula('1032456789');
    setTelefono('314 509 2218');
    setMascota('Rocky');
    setEspecie('Perro · Criollo');
    setServicio('Consulta general');
    setDomicilio('Cll. 134 # 19-12, Casa 8');
    setSector('Sector Norte');
    setFranja('14:00–16:00');
  };

  const buildPayload = () => ({
    tutor: tutor.trim(),
    cedula: normalizeCedula(cedula),
    telefono: telefono.trim(),
    mascota: mascota.trim(),
    especie,
    servicio,
    requiereEcografo: isEcografia,
    domicilio: domicilio.trim(),
    sector,
    franja,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveVisit(buildPayload(), true);
  };

  const handleSaveToInbox = () => {
    const form = document.getElementById('solicitud-form') as HTMLFormElement | null;
    if (form && !form.reportValidity()) return;
    onSaveVisit(buildPayload(), false);
  };

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-page-margin py-gutter-xl flex flex-col gap-gutter-xl">
      <div className="flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-gutter-xs text-light-primary hover:underline w-fit cursor-pointer"
          >
            <span className="material-symbols-outlined text-body-md" aria-hidden="true">
              arrow_back
            </span>
            <span className="font-label text-label-md">Volver a la agenda</span>
          </button>
          <h1 className="font-headline text-headline-lg text-light-on-surface">
            Registrar nueva solicitud
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Ingresa los datos del tutor, la mascota y la franja tentativa para pasar a asignación de profesional.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={applyPresetLuna}
            className={
              activePreset === 'luna'
                ? 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-md whitespace-nowrap cursor-pointer'
                : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer'
            }
          >
            Ejemplo: Laura · Luna (Ecografía)
          </button>
          <button
            type="button"
            onClick={applyPresetConsulta}
            className={
              activePreset === 'consulta'
                ? 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-variant text-light-primary font-label text-label-md whitespace-nowrap cursor-pointer'
                : 'px-gutter-md py-gutter-xs rounded-full bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-md hover:bg-light-surface-container-low whitespace-nowrap cursor-pointer'
            }
          >
            Ejemplo: Consulta general
          </button>
        </div>
      </div>

      <form
        id="solicitud-form"
        onSubmit={handleSubmit}
        className="bg-light-surface-container-lowest border border-light-outline-variant rounded-lg p-gutter-xl flex flex-col gap-gutter-xl"
      >
        {/* Section 1: Tutor y Contacto */}
        <fieldset className="flex flex-col gap-gutter-md">
          <legend className="font-headline text-headline-sm text-light-on-surface mb-gutter-xs">
            1. Tutor y contacto
          </legend>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Nombre del tutor
              </span>
              <input
                type="text"
                value={tutor}
                onChange={(e) => setTutor(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Cédula del tutor
              </span>
              <input
                type="text"
                value={cedula}
                onChange={(e) => setCedula(e.target.value)}
                inputMode="numeric"
                placeholder="Ej. 1000000001"
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Celular de contacto
              </span>
              <div className="relative flex items-center">
                <span
                  className="material-symbols-outlined absolute left-gutter-md text-light-on-surface-variant text-title-md pointer-events-none"
                  aria-hidden="true"
                >
                  call
                </span>
                <input
                  type="tel"
                  value={telefono}
                  onChange={(e) => setTelefono(e.target.value)}
                  inputMode="numeric"
                  required
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest pl-10 pr-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </label>
          </div>
        </fieldset>

        {/* Section 2: Mascota y Servicio */}
        <fieldset className="flex flex-col gap-gutter-md pt-gutter-lg border-t border-light-outline-variant">
          <legend className="font-headline text-headline-sm text-light-on-surface mb-gutter-xs">
            2. Mascota y servicio solicitado
          </legend>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg">
            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Nombre de la mascota
              </span>
              <input
                type="text"
                value={mascota}
                onChange={(e) => setMascota(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Especie y raza
              </span>
              <select
                value={especie}
                onChange={(e) => setEspecie(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {SPECIES_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Servicio
              </span>
              <select
                value={servicio}
                onChange={(e) => setServicio(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {SERVICE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {isEcografia && (
            <div className="rounded-md bg-light-secondary-container px-gutter-lg py-gutter-md flex items-center gap-gutter-md">
              <span
                className="material-symbols-outlined text-light-on-secondary-container shrink-0"
                aria-hidden="true"
              >
                medical_services
              </span>
              <p className="font-body text-body-sm text-light-on-secondary-container">
                <strong>Requisito automático:</strong> La ecografía exige profesional habilitado con{' '}
                <strong>ecógrafo portátil</strong> disponible en su ruta.
              </p>
            </div>
          )}
        </fieldset>

        {/* Section 3: Domicilio, Sector y Franja */}
        <fieldset className="flex flex-col gap-gutter-md pt-gutter-lg border-t border-light-outline-variant">
          <legend className="font-headline text-headline-sm text-light-on-surface mb-gutter-xs">
            3. Domicilio, sector y franja tentativa
          </legend>
          <div className="grid grid-cols-12 gap-gutter-lg">
            <label className="col-span-12 md:col-span-6 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Dirección de domicilio
              </span>
              <input
                type="text"
                value={domicilio}
                onChange={(e) => setDomicilio(e.target.value)}
                required
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </label>

            <label className="col-span-12 sm:col-span-6 md:col-span-3 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Sector
              </span>
              <select
                value={sector}
                onChange={(e) => setSector(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {FORM_SECTORS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </label>

            <label className="col-span-12 sm:col-span-6 md:col-span-3 flex flex-col gap-gutter-xs">
              <span className="font-label text-label-md text-light-on-surface">
                Franja tentativa
              </span>
              <select
                value={franja}
                onChange={(e) => setFranja(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-gutter-md py-gutter-sm font-mono text-mono-md text-light-on-surface tabular-nums focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </fieldset>

        {/* Form Actions */}
        <div className="pt-gutter-lg border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-gutter-md">
          <button
            type="button"
            onClick={onCancel}
            className="px-gutter-lg py-gutter-md rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg transition-colors duration-120 cursor-pointer"
          >
            Cancelar
          </button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-gutter-md">
            <button
              type="button"
              onClick={handleSaveToInbox}
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-surface-container-lowest text-light-primary border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-120 whitespace-nowrap cursor-pointer"
            >
              <span className="font-label text-label-lg">Guardar en bandeja por asignar</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center justify-center gap-gutter-sm px-gutter-lg py-gutter-md rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-120 whitespace-nowrap cursor-pointer"
            >
              <span className="font-label text-label-lg">Guardar y asignar profesional</span>
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                arrow_forward
              </span>
            </button>
          </div>
        </div>
      </form>
    </main>
  );
};
