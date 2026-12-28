/**
 * Rehace la retención de un recibo con las órdenes como están hoy (PL-EMB-2b): la base embargable es la de la foto y las
 * órdenes, las de hoy. De la que se revisa rige lo que hoy ordena; de las demás, la mayor entre lo que pidieron y piden.
 */
import { baseDelEmbargo, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { CONCEPTO_DE_LA_MEDICION, contextoDe, margenDe, pidiendo, type ReciboMedido } from './disputa-al-pagar.js';
import { retenerEnOrden } from './embargos.js';
import type { DescuentoDeCalculo } from './entrada.js';
import { esAlimentosVigentes, porOrdenDeEmbargo } from './orden-de-embargos.js';
import { reemplazadasEn, type OrdenParaMedir } from './orden-para-medir.js';
import { pedidoDel } from './pedido-en-la-liquidacion.js';

export interface PedidoDeRehacer {
  /** Las órdenes de la persona como están hoy. */
  ordenes: readonly OrdenParaMedir[];
  /** La orden que se revisa. */
  descuentoId: string;
  /** Las que ya no compiten: puestas por error o cesadas. */
  excluidas: ReadonlySet<string>;
  /** Lo que cada orden ya tomó antes en el mismo mes, por descuento. */
  descontadoEnElMes: ReadonlyMap<string, number>;
  /** Lo más que la orden que se revisa puede tomar: con su total corregido, lo que le quedaba en ese recibo. */
  tope?: number | undefined;
}

export interface ReciboRehecho {
  /** Lo que hoy tomaría cada orden. */
  tomado: ReadonlyMap<string, number>;
  /** Lo que hoy pide la orden que se revisa, sin mirar el límite de la ley. */
  pedido: number;
}

interface Medida {
  recibo: ReciboMedido;
  contexto: ContextoDeEmbargos;
  margen: MargenDelRecibo;
  datos: PedidoDeRehacer;
}

/** La orden vista por el motor: sin saldo, que el exceso sobre el total se reparte aparte; la revisada, hasta su tope. */
function comoHoy({ datos }: Medida, { descuento }: OrdenParaMedir): DescuentoDeCalculo {
  const descontadoEnElMes = datos.descontadoEnElMes.get(descuento.id) ?? 0;
  const saldo = descuento.id === datos.descuentoId ? (datos.tope ?? null) : null;
  return { ...descuento, conceptoId: CONCEPTO_DE_LA_MEDICION, saldo, descontadoEnElMes };
}

function version(medida: Medida, orden: OrdenParaMedir): DescuentoDeCalculo {
  const { recibo, contexto, margen, datos } = medida;
  const hoy = comoHoy(medida, orden);
  if (hoy.id === datos.descuentoId) return hoy;
  const antes = recibo.datos.ordenes.find(({ descuentoId }) => descuentoId === hoy.id)?.pidio ?? 0;
  const pide = pedidoDel(contexto, hoy, baseDelEmbargo(hoy, margen));
  return pidiendo(hoy, Math.max(antes, pide), recibo.periodo);
}

/**
 * Las que corren en el período. La revisada a la que ya no le quedaba nada (tope cero) no compite: de ser de alimentos,
 * seguiría contando como presente y a las comunes se les mediría con el límite reducido (CT arts. 96 y 97).
 */
function compiten({ recibo, datos }: Medida): OrdenParaMedir[] {
  const reemplazadas = reemplazadasEn(datos.ordenes, recibo.periodo.hasta);
  const sinNada = datos.tope === 0 ? datos.descuentoId : null;
  return datos.ordenes.filter(
    ({ descuento }) =>
      descuento.fechaDeInicio <= recibo.periodo.hasta &&
      !datos.excluidas.has(descuento.id) &&
      descuento.id !== sinNada &&
      !reemplazadas.has(descuento.id),
  );
}

export function rehacerRecibo(recibo: ReciboMedido, datos: PedidoDeRehacer): ReciboRehecho {
  const contexto = { ...contextoDe(recibo), enLaLiquidacion: recibo.enLaLiquidacion };
  const medida: Medida = { recibo, contexto, margen: margenDe(recibo), datos };
  const ordenes = compiten(medida)
    .map((orden) => version(medida, orden))
    .sort(porOrdenDeEmbargo);
  const { retenido } = retenerEnOrden(contexto, {
    alimentos: ordenes.filter(esAlimentosVigentes),
    comunes: ordenes.filter((orden) => !esAlimentosVigentes(orden)),
    margen: medida.margen,
    alimentosEnElRecibo: hubieronAlimentos(medida),
  });
  const propia = ordenes.find(({ id }) => id === datos.descuentoId);
  return {
    tomado: new Map(retenido.previas.map(({ descuento, monto }) => [descuento.id, monto])),
    pedido: propia ? pedidoDel(contexto, propia, baseDelEmbargo(propia, medida.margen)) : 0,
  };
}

/**
 * ¿Corrió en el recibo **otra** orden que hoy es de alimentos? La que se revisa no cuenta contra sí misma (si hoy es de
 * alimentos, ya compite). De la que hoy no se lee, vale lo que decía el recibo.
 */
function hubieronAlimentos({ recibo, datos }: Medida): boolean {
  const hoy = new Map(datos.ordenes.map(({ descuento }) => [descuento.id, esAlimentosVigentes(descuento)]));
  return recibo.datos.ordenes.some(
    ({ descuentoId, corrio, alimentos }) =>
      corrio &&
      descuentoId !== datos.descuentoId &&
      !datos.excluidas.has(descuentoId) &&
      (hoy.get(descuentoId) ?? alimentos === 'si'),
  );
}
