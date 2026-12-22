import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';

/** Lo que se sabe de un ciclo para revisar si su costo pasa del valor neto de lo que se espera cosechar (§3.6). */
export interface BaseDelDeterioro {
  /** Lo gastado a la fecha del reporte (costo real bruto, sin restar cosechas ni pérdidas): con él se mide el presupuesto pendiente. */
  gastado: string;
  /** Las pérdidas vigentes a la fecha del reporte, por el monto guardado: ya son gasto y salen de la base. */
  perdidas: string;
  /** Lo trasladado a Activos fijos (neto de reversas) a la fecha del reporte. */
  trasladado: string;
  /** El ciclo tiene un cierre vigente hasta la fecha del reporte. */
  cerrado: boolean;
  /** Todo el presupuesto del ciclo; `"0.00"` si no tiene. */
  presupuestoTotal: string;
  /** Lo presupuestado para meses posteriores a la fecha del reporte. */
  presupuestoPosterior: string;
  /** Producción esperada × precio de referencia del principal × (1 − costos de venta); nulo sin producción esperada o sin precio. */
  valorNeto: string | null;
}

/** El resultado: el monto (nulo si no hay con qué compararlo) y de qué se partió. */
export interface DeterioroPosible {
  monto: string | null;
  /** Sin presupuesto se compara solo lo gastado. */
  soloGastado: boolean;
  /** Sin producción esperada o sin precio no hay valor neto: `sin_precio_para_valor_neto`. */
  sinValorNeto: boolean;
  /** La plantación ya se trasladó a Activos fijos: su deterioro se revisa allí. */
  trasladado: boolean;
  /** Ya cerrado: no queda nada que estimar; el deterioro es el que midió el cierre. */
  cerrado: boolean;
}

const SIN_MONTO = { monto: null, soloGastado: false, sinValorNeto: false, trasladado: false, cerrado: false };

/**
 * Deterioro posible: lo gastado menos las pérdidas (ya reconocidas como gasto, NIIF Pymes 13.13 (a)), más lo que falta
 * por gastar del presupuesto (lo mayor entre el presupuesto total menos lo gastado bruto y el de los meses posteriores),
 * contra el valor neto de lo que se espera cosechar. Sin presupuesto no hay pendiente. No resta las cosechas: compara con
 * la producción esperada completa. No muestra monto un ciclo ya trasladado a Activos fijos ni, después de eso, uno
 * cerrado (el cierre ya midió su deterioro). Es un aviso, no una partida (LAT art. 21: no es deducible hasta que la
 * pérdida se realiza).
 */
export function deterioroPosible(base: BaseDelDeterioro): DeterioroPosible {
  if (aCentavos(base.trasladado) > 0) return { ...SIN_MONTO, trasladado: true };
  if (base.cerrado) return { ...SIN_MONTO, cerrado: true };
  if (base.valorNeto === null) return { ...SIN_MONTO, sinValorNeto: true };
  const gastado = aCentavos(base.gastado);
  const total = aCentavos(base.presupuestoTotal);
  const soloGastado = total <= 0;
  const pendiente = soloGastado ? 0 : Math.max(total - gastado, aCentavos(base.presupuestoPosterior), 0);
  const exceso = gastado - aCentavos(base.perdidas) + pendiente - aCentavos(base.valorNeto);
  return { ...SIN_MONTO, monto: deCentavos(Math.max(exceso, 0)), soloGastado };
}
