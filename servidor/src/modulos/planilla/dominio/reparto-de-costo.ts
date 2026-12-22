import { sumaDeLineas } from './calculo/lineas.js';
import type { LineaCalculada, ReciboCalculado } from './calculo/salida.js';
import { NATURALEZAS } from './naturalezas.js';
import type { DestinoDelCosto } from './datos-de-puesto.js';

/** Cómo se reparte el costo de un recibo: un destino con su parte salarial y las cargas (`costos_de_recibo`, §3.14). */
export interface CostoDeRecibo {
  destino: DestinoDelCosto;
  localidadDeDestinoId: string;
  departamentoId: string | null;
  /** Centavos: lo devengado, sin el reintegro de descuentos (no es gasto). */
  salarial: number;
  /** Centavos: los aportes patronales más las provisiones. */
  cargas: number;
}

/** Lo devengado que es costo: el reintegro de un descuento devuelve un dinero ya descontado, no es un gasto. */
export const costoSalarialDe = (devengado: number, lineas: readonly LineaCalculada[]): number =>
  devengado - sumaDeLineas(lineas, ({ naturaleza }) => 'devuelveDescuento' in NATURALEZAS[naturaleza]);

/**
 * El costo de un recibo a su destino (el de la condición, en la localidad y el departamento de la persona): la parte
 * salarial es lo devengado sin reintegros y las cargas son los aportes y las provisiones, de modo que `salarial + cargas`
 * cuadra con `devengado + aportes + provisiones` menos lo reintegrado. El reparto por labor de Cultivos y Ganadería lo parte después (PL-11).
 */
export function costoDelRecibo(
  recibo: Pick<ReciboCalculado, 'devengado' | 'aportes' | 'provisiones' | 'lineas'>,
  donde: { destino: DestinoDelCosto; localidadId: string; departamentoId: string | null },
): CostoDeRecibo {
  return {
    destino: donde.destino,
    localidadDeDestinoId: donde.localidadId,
    departamentoId: donde.departamentoId,
    salarial: costoSalarialDe(recibo.devengado, recibo.lineas),
    cargas: recibo.aportes + recibo.provisiones,
  };
}
