import type { ReciboCalculado } from './calculo/salida.js';
import type { DestinoDelCosto } from './datos-de-puesto.js';

/** Cómo se reparte el costo de un recibo: un destino con su parte salarial y las cargas (`costos_de_recibo`, §3.14). */
export interface CostoDeRecibo {
  destino: DestinoDelCosto;
  localidadDeDestinoId: string;
  departamentoId: string | null;
  /** Centavos: lo devengado. */
  salarial: number;
  /** Centavos: los aportes patronales más las provisiones. */
  cargas: number;
}

/**
 * El costo de un recibo a su destino (el de la condición, en la localidad y el departamento de la persona): la parte
 * salarial es lo devengado y las cargas son los aportes y las provisiones, de modo que `salarial + cargas` cuadra siempre
 * con `devengado + aportes + provisiones`. El reparto por labor de Cultivos y Ganadería lo parte después (PL-11).
 */
export function costoDelRecibo(
  recibo: Pick<ReciboCalculado, 'devengado' | 'aportes' | 'provisiones'>,
  donde: { destino: DestinoDelCosto; localidadId: string; departamentoId: string | null },
): CostoDeRecibo {
  return {
    destino: donde.destino,
    localidadDeDestinoId: donde.localidadId,
    departamentoId: donde.departamentoId,
    salarial: recibo.devengado,
    cargas: recibo.aportes + recibo.provisiones,
  };
}
