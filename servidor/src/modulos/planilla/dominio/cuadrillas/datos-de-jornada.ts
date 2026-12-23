import type { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ClaseDeCuadrilla } from './datos-de-cuadrilla.js';

export const ORIGENES_DE_JORNADA = ['manual', 'cultivos', 'ganaderia'] as const;
export const ESTADOS_DE_JORNADA = ['vigente', 'anulada'] as const;
export const FORMAS_DE_PAGO_DEL_ASISTENTE = ['dia', 'tarea', 'dia_y_tarea', 'sueldo'] as const;

export type OrigenDeJornada = (typeof ORIGENES_DE_JORNADA)[number];
export type EstadoDeJornada = (typeof ESTADOS_DE_JORNADA)[number];
export type FormaDePagoDelAsistente = (typeof FORMAS_DE_PAGO_DEL_ASISTENTE)[number];

/** Lo que se escribe al anotar una jornada en el lugar de trabajo: sin nombres. */
export interface DatosEscritosDeJornada {
  localidadId: string;
  fecha: string;
  personas: number;
  /** Días completos y medios días entre todos; sin ellos, uno por persona. */
  jornales: string | null;
  unidades: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeJornada {
  id: Identificador<'JornadaDeCuadrilla'>;
  empresaId: Identificador<'Empresa'>;
  cuadrillaId: string;
  clase: ClaseDeCuadrilla;
  localidadId: string;
  grupoDePagoId: string | null;
  fecha: string;
  personas: number;
  jornales: string;
  unidades: string | null;
  unidad: string | null;
  conceptoDeUnidadesId: string | null;
  tarifaDiaria: string | null;
  tarifaPorUnidad: string | null;
  origen: OrigenDeJornada;
  documentoDeOrigenId: string | null;
  /** Cuándo se repartió por última vez: es la versión del reparto. */
  repartidaEn: string | null;
  repartidaPor: string | null;
  estado: EstadoDeJornada;
  anuladaEn: string | null;
  anuladaPor: string | null;
  motivoDeAnulacion: string | null;
  observaciones: string | null;
}
