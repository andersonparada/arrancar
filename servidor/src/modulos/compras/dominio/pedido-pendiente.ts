/**
 * Lo que de una línea de orden todavía es «pedido» para Presupuestos (§9 del diseño). En bodega es
 * pedida − max(facturada, recibida) − cerrada; en lo demás, pedida − facturada − cerrada: la conformidad no la baja,
 * porque el gasto aún no está en lo real. Lo recibido va sin lo que regresó: lo que no se repone ya se resta como no
 * esperado. Las cantidades van en diezmilésimas de la unidad pedida.
 */
import { efectoDeLasNotas, SIN_FACTURAR } from './cotejo.js';

export interface CantidadesDeLaLinea {
  entraABodega: boolean;
  pedida: bigint;
  cerrada: bigint;
  /** Por recibos de la orden, menos lo devuelto antes de la factura. */
  porRecibos: bigint;
  /** Recibida directo de la factura en «Por recibir». */
  directa: bigint;
  /** De facturas y notas de débito. */
  facturada: bigint;
  devueltaConReposicion: bigint;
  devueltaSinReposicion: bigint;
  /** De las entradas de sus recibos, lo que ya se ligó en bodega a una factura. */
  ligadaEnBodega: bigint;
  /** Recibida sin precio: no entró a la bodega y no cuenta en lo real. */
  sinPrecio: bigint;
}

export interface PendienteDeLaLinea {
  /** Lo que sigue como pedido. */
  pendiente: bigint;
  /** De la entrega sin ligar en bodega, la parte que ya cobra una factura: entre 0 y 1. */
  yaFacturadoDeLaEntrega: number;
}

const noNegativo = (valor: bigint) => (valor > 0n ? valor : 0n);
const menor = (a: bigint, b: bigint) => (a < b ? a : b);
const mayor = (a: bigint, b: bigint) => (a > b ? a : b);

/** Facturado que todavía no está ligado en bodega, sobre lo que en bodega sigue «por facturar». */
function parteYaFacturada(linea: CantidadesDeLaLinea, facturadaNeta: bigint): number {
  const sinLigar = noNegativo(linea.porRecibos - linea.ligadaEnBodega);
  if (sinLigar === 0n) return 0;
  const cobrada = noNegativo(facturadaNeta - linea.directa - linea.ligadaEnBodega);
  return Number(menor(cobrada, sinLigar)) / Number(sinLigar);
}

export function pendienteDelPedido(linea: CantidadesDeLaLinea): PendienteDeLaLinea {
  const facturado = {
    ...SIN_FACTURAR,
    cantidad: linea.facturada,
    devueltaConReposicion: linea.devueltaConReposicion,
    devueltaSinReposicion: linea.devueltaSinReposicion,
  };
  const efecto = efectoDeLasNotas(linea.porRecibos + linea.directa, facturado);
  const conValor = noNegativo(efecto.recibida - linea.sinPrecio);
  const cubierta = linea.entraABodega ? mayor(efecto.facturada, conValor) : efecto.facturada;
  return {
    pendiente: noNegativo(linea.pedida - linea.cerrada - efecto.noEsperada - cubierta),
    yaFacturadoDeLaEntrega: linea.entraABodega ? parteYaFacturada(linea, efecto.facturada) : 0,
  };
}
