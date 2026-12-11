import React from 'react';
import { VisitStatus } from '../types';

interface StatusBadgeProps {
  estado: VisitStatus;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ estado }) => {
  if (estado === 'por_asignar') {
    return (
      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-status-unassigned-bg text-status-unassigned-fg shrink-0">
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          assignment_late
        </span>
        <span className="font-label text-label-md whitespace-nowrap">Por asignar</span>
      </span>
    );
  }

  if (estado === 'pendiente_aceptacion') {
    return (
      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-status-pending-bg text-status-pending-fg shrink-0">
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          schedule
        </span>
        <span className="font-label text-label-md whitespace-nowrap">Pendiente de aceptación</span>
      </span>
    );
  }

  if (estado === 'aceptada_profesional') {
    return (
      <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-light-secondary-container text-light-on-secondary-container shrink-0">
        <span className="material-symbols-outlined text-body-md" aria-hidden="true">
          thumb_up
        </span>
        <span className="font-label text-label-md whitespace-nowrap">Aceptada por profesional</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-gutter-xs px-gutter-md py-gutter-xs rounded-full bg-status-confirmed-bg text-status-confirmed-fg shrink-0">
      <span className="material-symbols-outlined text-body-md" aria-hidden="true">
        check_circle
      </span>
      <span className="font-label text-label-md whitespace-nowrap">Cita confirmada</span>
    </span>
  );
};
