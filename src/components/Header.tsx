import React from 'react';
import { AppView } from '../types';

interface HeaderProps {
  currentView: AppView;
  professional: boolean;
  identity: string;
  canManage: boolean;
  onExit?: () => void;
  onNavigate: (view: AppView) => void;
}

export const Header: React.FC<HeaderProps> = ({ currentView, onNavigate, professional, identity, canManage, onExit }) => {
  const navBtnClass = (active: boolean, withIcon = false) =>
    [
      'px-gutter-md py-gutter-sm rounded font-label text-label-lg whitespace-nowrap shrink-0 transition-colors duration-120',
      withIcon ? 'flex items-center gap-gutter-xs' : '',
      active
        ? 'bg-light-surface-variant text-light-primary'
        : 'text-light-on-surface-variant hover:bg-light-surface-container-low',
    ].join(' ');

  return (
    <header className="bg-light-surface-container-lowest border-b border-light-outline-variant sticky top-0 z-20">
      <div className="max-w-7xl mx-auto px-page-margin py-gutter-md flex flex-wrap items-center justify-between gap-gutter-lg">
        <div className="flex flex-wrap items-center gap-gutter-xl">
          <button
            type="button"
            onClick={() => onNavigate('agenda')}
            className="flex items-center gap-gutter-md text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary rounded cursor-pointer"
          >
            <svg
              width="40"
              height="40"
              viewBox="0 0 40 40"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <ellipse
                cx="9.5"
                cy="15.5"
                rx="3.4"
                ry="4.6"
                transform="rotate(-18 9.5 15.5)"
                fill="#134647"
              />
              <ellipse
                cx="16.2"
                cy="10.2"
                rx="3.4"
                ry="4.8"
                transform="rotate(-6 16.2 10.2)"
                fill="#134647"
              />
              <ellipse
                cx="24.2"
                cy="10.2"
                rx="3.4"
                ry="4.8"
                transform="rotate(6 24.2 10.2)"
                fill="#C86446"
              />
              <ellipse
                cx="30.8"
                cy="15.5"
                rx="3.4"
                ry="4.6"
                transform="rotate(18 30.8 15.5)"
                fill="#134647"
              />
              <path
                d="M20 15.5L9.5 23.8V32.5C9.5 33.9 10.6 35 12 35H16.8V28.5C16.8 27.6 17.5 27 18.4 27H21.6C22.5 27 23.2 27.6 23.2 28.5V35H28C29.4 35 30.5 33.9 30.5 32.5V23.8L20 15.5Z"
                fill="#134647"
              />
            </svg>
            <div className="flex flex-col">
              <span className="font-headline text-title-md text-brand-petrol whitespace-nowrap">
                Huella en Casa
              </span>
              <span className="font-body text-label-md text-light-on-surface-variant whitespace-nowrap">
                Coordinación de citas
              </span>
            </div>
          </button>

          {!professional && <nav aria-label="Navegación principal" className="flex flex-wrap items-center gap-gutter-xs">
            <button
              type="button"
              onClick={() => onNavigate('agenda')}
              aria-current={currentView === 'agenda' ? 'page' : undefined}
              className={navBtnClass(currentView === 'agenda')}
            >
              Agenda de visitas
            </button>
            <button
              type="button"
              onClick={() => onNavigate('registrar')}
              aria-current={currentView === 'registrar' ? 'page' : undefined}
              className={navBtnClass(currentView === 'registrar')}
            >
              Nueva solicitud
            </button>
            <button
              type="button"
              onClick={() => onNavigate('asignar')}
              aria-current={currentView === 'asignar' ? 'page' : undefined}
              className={navBtnClass(currentView === 'asignar')}
            >
              Asignar profesional
            </button>
            <button
              type="button"
              onClick={() => onNavigate('movil')}
              aria-current={currentView === 'movil' ? 'page' : undefined}
              className={navBtnClass(currentView === 'movil', true)}
            >
              <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                smartphone
              </span>
              <span>Vista móvil</span>
            </button>
            {canManage && <button type="button" onClick={() => onNavigate('gestion')}
              aria-current={currentView === 'gestion' ? 'page' : undefined}
              className={navBtnClass(currentView === 'gestion')}>Veterinarios y cupos</button>}
          </nav>}
        </div>

        <div className="flex flex-wrap min-w-0 items-center gap-gutter-md">
          <span className="font-body text-body-sm text-light-on-surface-variant break-words">
            {import.meta.env.VITE_SUPABASE_URL && <span>Supabase · {new URL(import.meta.env.VITE_SUPABASE_URL).hostname.split('.')[0]} · </span>}
            Bogotá · {new Intl.DateTimeFormat('es-CO', {timeZone: 'America/Bogota', dateStyle: 'medium'}).format(new Date())}
          </span>
          <span className="px-gutter-md py-gutter-xs rounded-full bg-light-surface-container text-light-on-surface font-label text-label-md break-all">
            {identity}
          </span>
          {onExit && <button type="button" className="text-light-primary underline" onClick={onExit}>Cerrar sesión</button>}
        </div>
      </div>
    </header>
  );
};
