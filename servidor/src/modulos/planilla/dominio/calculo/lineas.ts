import type { ConceptoDeCalculo, TramoDeCalculo } from './entrada.js';
import { CERO, sumar, type Fraccion } from './fraccion.js';
import type { LineaCalculada, OrigenDeLinea } from './salida.js';

/** Lo que cambia de una línea a otra; lo demás sale del concepto. */
export interface DatosDeLinea {
  monto: number;
  origen: OrigenDeLinea;
  cantidad?: string | null;
  valor?: string | null;
  base?: number | null;
  novedadId?: string | null;
  descuentoProgramadoId?: string | null;
  semanaDesde?: string | null;
  fechaDelAsueto?: string | null;
  fecha?: string | null;
  tiempoPerdido?: number | null;
  periodoDePrestacion?: string | null;
}

/** De qué sale la línea y qué fecha o período cubre; nulo lo que no aplica. */
const referenciasDe = (datos: DatosDeLinea) => ({
  novedadId: datos.novedadId ?? null,
  descuentoProgramadoId: datos.descuentoProgramadoId ?? null,
  semanaDesde: datos.semanaDesde ?? null,
  fechaDelAsueto: datos.fechaDelAsueto ?? null,
  fecha: datos.fecha ?? null,
  tiempoPerdido: datos.tiempoPerdido ?? null,
  periodoDePrestacion: datos.periodoDePrestacion ?? null,
});

/** Una línea del recibo con la foto de lo que el concepto afecta. */
export function lineaDe(concepto: ConceptoDeCalculo, datos: DatosDeLinea): LineaCalculada {
  return {
    conceptoId: concepto.id,
    codigo: concepto.codigo,
    claveDeSistema: concepto.claveDeSistema,
    tipo: concepto.tipo,
    naturaleza: concepto.naturaleza,
    afectaciones: concepto.afectaciones,
    cantidad: datos.cantidad ?? null,
    valor: datos.valor ?? null,
    base: datos.base ?? null,
    monto: datos.monto,
    origen: datos.origen,
    ...referenciasDe(datos),
    pendienteNoDescontado: 0,
  };
}

/** La suma de los montos de las líneas que cumplen la condición. */
export function sumaDeLineas(lineas: readonly LineaCalculada[], cumple: (linea: LineaCalculada) => boolean): number {
  return lineas.filter(cumple).reduce((suma, linea) => suma + linea.monto, 0);
}

/** Líneas de sistema que además cuentan días pagados (séptimo y asuetos), por tramo de la condición. */
export interface LineasConDias {
  lineas: LineaCalculada[];
  diasPorTramo: Map<TramoDeCalculo, Fraccion>;
  /** De qué fecha son esos días: la bonificación va una sola vez por fecha (BONI-1). */
  diasPorFecha: Map<string, Fraccion>;
}

export const sinLineas = (): LineasConDias => ({ lineas: [], diasPorTramo: new Map(), diasPorFecha: new Map() });

/** Suma días pagados a un tramo. */
export function sumarDiasAlTramo(resultado: LineasConDias, tramo: TramoDeCalculo, dias: Fraccion): void {
  resultado.diasPorTramo.set(tramo, sumar(resultado.diasPorTramo.get(tramo) ?? CERO, dias));
}
