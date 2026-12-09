import type { ActividadDeJornada } from '../../dominio/jornada.js';

/** Una jornada de captura en serie tal como la ve la lista. */
export interface JornadaDto {
  id: string;
  fecha: string;
  localidadId: string;
  localidadNombre: string;
  loteId: string | null;
  loteNombre: string | null;
  actividad: ActividadDeJornada;
  responsable: string;
  observaciones: string | null;
  cerrada: boolean;
}

/** Lo que se recibe para abrir una jornada, ya validado en su forma. */
export interface SolicitudDeJornada {
  fecha: string;
  localidadId: string;
  loteId: string | null;
  actividad: ActividadDeJornada;
  responsable: string;
  observaciones: string | null;
}

export interface FiltroDeJornadas {
  localidadId?: string;
  actividad?: ActividadDeJornada;
  desde?: string;
  hasta?: string;
}
