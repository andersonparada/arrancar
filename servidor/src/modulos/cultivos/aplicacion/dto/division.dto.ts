import type { SolicitudDeSuperficie } from './ciclo.dto.js';

/** Quién mira: dividir y ver divisiones es dinero, y exige `cultivos.costos.ver` (S-2). */
export interface VistaDeDivisiones {
  verCostos: boolean;
  /** Si tiene `cultivos.ciclos.editar`: sin él no se copia el presupuesto al dividir. */
  puedeEditarCiclos: boolean;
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
  /** Copiar al ciclo nuevo la parte proporcional del presupuesto de los meses que faltan. */
  copiarPresupuesto: boolean;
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
  estado: 'vigente' | 'anulada';
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  renglones: RenglonDeDivisionDto[];
}
