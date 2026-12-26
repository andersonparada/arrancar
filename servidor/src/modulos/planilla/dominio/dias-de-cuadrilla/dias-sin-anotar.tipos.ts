import type { TipoDeContrato, TipoDePago } from '../datos-de-puesto.js';
import type { SituacionDelDia } from './datos-del-dia.js';

/** Una cuadrilla propia y abierta del grupo de pago que se revisa. */
export interface CuadrillaQueAnota {
  id: string;
  nombre: string;
  localidadId: string;
}

/** Lo que rige a una persona mientras coinciden su relación laboral y su condición. */
export interface TramoDeCondicion {
  trabajadorId: string;
  nombre: string;
  localidadId: string;
  fechaDeInicio: string;
  fechaDeFin: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  tipoDePago: TipoDePago;
  tipoDeContrato: TipoDeContrato;
  fechaAncla: string;
  esMadre: boolean;
}

export interface AsistenciaAnotada {
  trabajadorId: string;
  cuadrillaId: string;
  fecha: string;
  situacion: SituacionDelDia;
  parte: number;
  /** Se dijo por qué el día no fue completo. */
  conCausa: boolean;
}

export interface DiaAnotadoDeCuadrilla {
  cuadrillaId: string;
  fecha: string;
  /** Falso en «Nadie trabajó». */
  conGente: boolean;
}

/** Lo que cubre días por fuera de El día de la cuadrilla: novedades y jornadas repartidas. */
export interface CoberturaAMano {
  trabajadorId: string;
  fecha: string;
  /** Desde 1, cubre esa cantidad de días seguidos; menos de 1, solo esa parte de la fecha. */
  dias: number;
}

export interface CuadrillaSinAnotar {
  cuadrillaId: string;
  nombre: string;
  fechas: string[];
}

export interface PersonaSinAnotar {
  trabajadorId: string;
  nombre: string;
  cuadrillaId: string;
  tipoDePago: TipoDePago;
  fechas: string[];
}

/** Los días sin trabajo ni ausencia anotados. `personas` trae todas sus fechas, también las de toda la cuadrilla. */
export interface DiasSinAnotar {
  cuadrillas: CuadrillaSinAnotar[];
  personas: PersonaSinAnotar[];
}

export const SIN_DIAS_PENDIENTES: DiasSinAnotar = { cuadrillas: [], personas: [] };
