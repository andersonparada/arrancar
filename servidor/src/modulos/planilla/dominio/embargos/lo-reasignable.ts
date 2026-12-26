/**
 * Cuánto de lo retenido por la línea de una orden puede pasar a otra que la resolución favorece
 * (`docs/modulos/diseno-planilla.md` §43, PL-EMB-2). Las condiciones de la resolución y del estado de cada orden las
 * exige la base.
 */
import { medirAlPagar, type ReciboMedido } from '../calculo/disputa-al-pagar.js';
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import type { PedidoSobreUnaLinea } from './frenan-las-demas.js';
import { medirRetenciones } from './disputa-de-la-retencion.js';
import { loReservado } from './lo-reservado.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from './retencion.js';

export interface PedidoDeReasignacion extends PedidoSobreUnaLinea {
  /** La línea de la orden que pierde el dinero. */
  lineaId: string;
  /** La orden que lo recibe. */
  destinoId: string;
  /** Lo que a la orden favorecida le falta de su mes y de su saldo; `null` sin tope (centavos). */
  topeDelDestino: number | null;
  /** Lo que ella ya retuvo en ese recibo más lo que ya se le pasó (centavos). */
  yaDelDestino: number;
  /** La orden que pierde es de alimentos, la que recibe es común y la de alimentos todavía cuenta. */
  alimentosACedidos: boolean;
}

export type ImpedimentoDeReasignacion = 'sin_medicion' | 'destino_no_corrio' | 'tras_el_cese' | 'alimentos_a_comun';

export type Reasignable = { maximo: number } | { impedimento: ImpedimentoDeReasignacion };

/** Ningún recibo llega a esto: medirlo dice todo lo que la orden tomaría. */
const TODO = 100_000_000_000;

function impedimentoDe(
  linea: LineaRetenida,
  recibo: ReciboMedido | undefined,
  { destinoId, alimentosACedidos }: PedidoDeReasignacion,
): ImpedimentoDeReasignacion | null {
  if (!recibo || recibo.datos.version !== 1 || recibo.datos.sinMedir !== null) return 'sin_medicion';
  if (linea.trasElCese || recibo.enLaLiquidacion) return 'tras_el_cese';
  if (!recibo.datos.ordenes.some(({ descuentoId, corrio }) => descuentoId === destinoId && corrio))
    return 'destino_no_corrio';
  return alimentosACedidos ? 'alimentos_a_comun' : null;
}

/** Lo que la favorecida tomaría del recibo sin las otras órdenes que la resolución nombra delante. */
function tomaria(
  recibo: ReciboMedido,
  ordenes: readonly OrdenParaMedir[],
  { destinoId, nombradas }: PedidoDeReasignacion,
): number {
  const fuera = new Set(nombradas.filter((id) => id !== destinoId));
  const sinEllas = {
    ...recibo,
    datos: { ...recibo.datos, ordenes: recibo.datos.ordenes.filter(({ descuentoId }) => !fuera.has(descuentoId)) },
  };
  const { enDisputa, sinMedir } = medirAlPagar(sinEllas, {
    ordenes: ordenes.filter(({ descuento }) => !fuera.has(descuento.id)),
    descuentoId: destinoId,
    monto: TODO,
  });
  return sinMedir === null ? TODO - enDisputa : 0;
}

/** Lo de la línea que no se ha pagado, devuelto, liberado ni reasignado, menos lo que frenan las órdenes sin nombrar. */
function libreDeLaLinea(persona: RetencionesDeUnaPersona, linea: LineaRetenida, pedido: PedidoDeReasignacion): number {
  const { devuelto } = medirRetenciones(persona, { siempre: pedido.siempre }).get(linea.lineaId)!;
  const salido = devuelto + linea.pagadoLibre + linea.pagadoLiberado + linea.liberable;
  return linea.monto - salido - loReservado(persona, linea, pedido);
}

export function loReasignable(persona: RetencionesDeUnaPersona, pedido: PedidoDeReasignacion): Reasignable | null {
  const linea = persona.lineas.find((otra) => otra.lineaId === pedido.lineaId);
  if (!linea) return null;
  const recibo = persona.recibos.get(linea.reciboId);
  const impedimento = impedimentoDe(linea, recibo, pedido);
  if (impedimento !== null) return { impedimento };
  const delDestino = tomaria(recibo!, persona.paraMedir.get(linea.reciboId) ?? [], pedido) - pedido.yaDelDestino;
  const topes = [delDestino, pedido.topeDelDestino ?? delDestino, libreDeLaLinea(persona, linea, pedido)];
  return { maximo: Math.max(0, Math.min(...topes)) };
}
