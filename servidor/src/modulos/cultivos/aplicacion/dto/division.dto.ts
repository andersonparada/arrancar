import type { SolicitudDeSuperficie } from './ciclo.dto.js';

/** Quién mira: dividir y ver divisiones es dinero, y exige `cultivos.costos.ver` (S-2). */
export interface VistaDeDivisiones {
  verCostos: boolean;
}

/**
 * Lo que se decide al dividir un ciclo: desde cuándo, el destino y el código del ciclo nuevo, las parcelas con el área
 * que pasan y la producción esperada de cada lado.
 */
export interface SolicitudDeDivision {
  fecha: string;
  codigo: string;
  nombre: string;
  destinoId: string | null;
  parcelas: SolicitudDeSuperficie[];
  /** La del ciclo nuevo, en la unidad base del producto principal. */
  produccionEsperada: string | null;
  /** La del origen, corregida; nula la deja como estaba. */
  produccionEsperadaDelOrigen: string | null;
  observaciones: string | null;
}

export interface FiltrosDeDivisiones {
  /** Las divisiones donde el ciclo es el origen o el nuevo. */
  cicloId?: string;
  incluirAnuladas?: boolean;
}

/** Lo que pasó al ciclo nuevo de un rubro. */
export interface RenglonDeDivisionDto {
  rubroId: string;
  rubroNombre: string;
  monto: string;
}

/** Una división tal como se ve en pantalla. El dinero va como texto. */
export interface DivisionDto {
  id: string;
  localidadId: string;
  cicloDeOrigenId: string;
  cicloDeOrigenCodigo: string;
  cicloNuevoId: string;
  cicloNuevoCodigo: string;
  fecha: string;
  areaTrasladadaM2: string;
  areaDelOrigenM2: string;
  monto: string;
  /** Cómo se trata el costo que llega tarde a esta división; se fijó al dividir. */
  politicaDeCostoTardio: 'repartir' | 'al_origen';
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  renglones: RenglonDeDivisionDto[];
}
