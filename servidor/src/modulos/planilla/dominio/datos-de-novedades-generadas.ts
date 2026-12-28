import type { PagoDeVacaciones } from './datos-de-novedad.js';

export interface UbicacionDeNovedad {
  localidadId: string;
  grupoDePagoId: string;
}

/** Lo que hace falta para una novedad que no se escribe en «Novedades»: la de un goce. */
export interface DatosDelGoceDeVacaciones extends UbicacionDeNovedad {
  trabajadorId: string;
  /** Primer día del goce. */
  fecha: string;
  /** Días calendario del goce. */
  cantidad: string;
  diasHabiles: string;
  pagoDeVacaciones: PagoDeVacaciones;
  observaciones: string | null;
}

export interface DatosDeNovedadDeCuadrilla extends UbicacionDeNovedad {
  trabajadorId: string;
  fecha: string;
  clase: 'dias' | 'unidades';
  conceptoId: string;
  cantidad: string;
  jornadaId: string;
  asistenteId: string;
}

export interface DatosDeNovedadDelDia extends UbicacionDeNovedad {
  trabajadorId: string;
  fecha: string;
  clase: 'dias' | 'horas' | 'horas_ordinarias' | 'unidades' | 'horas_en_descanso_o_asueto';
  conceptoId: string;
  cantidad: string;
  precio: string | null;
  parteDelDia: string | null;
  parteGarantizada: string | null;
  asistenciaDelDiaId: string;
  /** El renglón del que nace o, si no nace de uno, la asistencia. */
  documentoDeOrigenId: string;
}

export interface DatosDeMontoDeRevision extends UbicacionDeNovedad {
  trabajadorId: string;
  fecha: string;
  conceptoId: string;
  monto: string;
  asistenciaDelDiaId: string;
  documentoDeOrigenId: string;
}
