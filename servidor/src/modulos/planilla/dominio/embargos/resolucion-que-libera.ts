/**
 * ¿Con esta resolución se puede liberar lo frenado de una línea? Es la regla de `planilla.resolucion_permite_liberar`
 * (migración 0142), para ofrecer solo las que sirven; al pedir, quien decide sigue siendo la base.
 */
import type { DatosDeResolucion } from './resolucion.js';

export interface ResolucionQueSeOfrece extends Pick<DatosDeResolucion, 'tipo' | 'destinoDeLoRetenido' | 'recibidaEl'> {
  id: string;
  descuentoId: string;
  anulada: boolean;
  favoreceAEsta: boolean | null;
  otrasOrdenes: readonly { descuentoId: string; favorecida: boolean }[];
}

export interface LineaPorLiberar {
  descuentoId: string;
  trasElCese: boolean;
  fechaDeDevengo: string;
}

/** Si nombra otras órdenes, debe favorecer a la de la línea; si no, estar registrada en ella. */
function favorece(resolucion: ResolucionQueSeOfrece, descuentoId: string): boolean {
  const { otrasOrdenes, favoreceAEsta } = resolucion;
  if (!otrasOrdenes.length) return resolucion.descuentoId === descuentoId;
  if (resolucion.descuentoId === descuentoId) return favoreceAEsta === true;
  return otrasOrdenes.some((orden) => orden.descuentoId === descuentoId && orden.favorecida);
}

const DEJAN_ENTREGAR = [null, 'entregar_al_acreedor', 'entregar_al_juzgado'];

/** `deLaOrden` son todas las que nombran la orden de la línea, incluidas las de no pagar. */
export function resolucionesQueLiberan(deLaOrden: readonly ResolucionQueSeOfrece[], linea: LineaPorLiberar): string[] {
  const noPagar = deLaOrden.filter((r) => r.tipo === 'no_pagar' && !r.anulada);
  return deLaOrden
    .filter((r) => !r.anulada && r.tipo !== 'no_pagar' && DEJAN_ENTREGAR.includes(r.destinoDeLoRetenido))
    .filter((r) => favorece(r, linea.descuentoId) && !noPagar.some((otra) => otra.recibidaEl > r.recibidaEl))
    .filter((r) => !linea.trasElCese || (r.destinoDeLoRetenido !== null && r.recibidaEl >= linea.fechaDeDevengo))
    .map((r) => r.id);
}
