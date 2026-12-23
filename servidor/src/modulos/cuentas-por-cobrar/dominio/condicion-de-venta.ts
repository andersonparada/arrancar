import { CondicionDeVentaInvalida, PagoInicialSinCaja } from './errores-de-credito.js';
import { PagoNoCuadra } from './errores-de-ventas.js';

export type CondicionDeVenta = 'contado' | 'credito' | 'mixto';
export type EntregaDeVenta = 'entregada' | 'pendiente';

/** Lo que decide qué pagos admite una venta. Dinero en centavos. */
export interface PagosSegunCondicion {
  condicion: CondicionDeVenta;
  entrega: EntregaDeVenta;
  totalEnCentavos: number;
  pagadoEnCentavos: number;
  conCliente: boolean;
}

/** El crédito y todo dinero de un pedido pasan por la cartera del cliente. */
export const usaCartera = ({ condicion, entrega, pagadoEnCentavos }: PagosSegunCondicion): boolean =>
  condicion !== 'contado' || (entrega === 'pendiente' && pagadoEnCentavos > 0);

function exigirSumaDeContado({ entrega, totalEnCentavos, pagadoEnCentavos }: PagosSegunCondicion): void {
  if (entrega === 'entregada' && pagadoEnCentavos !== totalEnCentavos) {
    throw new PagoNoCuadra('Lo pagado no es el total de la venta.');
  }
  if (pagadoEnCentavos > totalEnCentavos) throw new PagoNoCuadra('Lo pagado pasa del total del pedido.');
}

function exigirSumaDeCredito({ condicion, totalEnCentavos, pagadoEnCentavos }: PagosSegunCondicion): void {
  if (condicion === 'credito' && pagadoEnCentavos > 0) {
    throw new CondicionDeVentaInvalida('Una venta al crédito no lleva pagos: con un pago inicial es mixta.');
  }
  if (condicion === 'mixto' && (pagadoEnCentavos === 0 || pagadoEnCentavos >= totalEnCentavos)) {
    throw new CondicionDeVentaInvalida('Una venta mixta lleva un pago mayor que cero y menor que el total.');
  }
}

/**
 * Cuánto se puede pagar al vender según la condición y la entrega (§4.4, §4.5), y que quien fía o deja un anticipo
 * sea un cliente conocido.
 * @throws PagoNoCuadra o CondicionDeVentaInvalida.
 */
export function exigirPagosSegunCondicion(datos: PagosSegunCondicion): void {
  if (datos.condicion === 'contado') exigirSumaDeContado(datos);
  else exigirSumaDeCredito(datos);
  if (usaCartera(datos) && !datos.conCliente) {
    throw new CondicionDeVentaInvalida('Al crédito o con anticipo, escoja el cliente.');
  }
}

/**
 * En la caja directa no hay turno donde guardar el pago inicial de una venta mixta ni el anticipo de un pedido; y un
 * pedido de contado no se podría entregar nunca, porque al entregar tampoco se cobra allí.
 * @throws PagoInicialSinCaja
 */
export function exigirCajaParaElPagoInicial(datos: PagosSegunCondicion & { esDirecta: boolean }): void {
  if (datos.esDirecta && datos.entrega === 'pendiente' && datos.condicion === 'contado') {
    throw new PagoInicialSinCaja('En la venta directa un pedido es solo al crédito: al entregarlo no se cobra allí.');
  }
  if (datos.esDirecta && datos.pagadoEnCentavos > 0 && usaCartera(datos)) {
    throw new PagoInicialSinCaja('En la venta directa venda al crédito sin pago y cobre desde Cobros.');
  }
}

/**
 * Lo que se puede cobrar al entregar un pedido: de contado, exactamente lo que falta; mixto, hasta lo que falta (el
 * resto queda fiado); al crédito, nada.
 * @throws PagoNoCuadra o CondicionDeVentaInvalida.
 */
export function exigirPagosDeEntrega(datos: {
  condicion: CondicionDeVenta;
  totalEnCentavos: number;
  anticipadoEnCentavos: number;
  cobradoEnCentavos: number;
}): void {
  const falta = datos.totalEnCentavos - datos.anticipadoEnCentavos;
  if (datos.condicion === 'contado' && datos.cobradoEnCentavos !== falta) {
    throw new PagoNoCuadra('Al entregar de contado se cobra exactamente lo que falta del pedido.');
  }
  if (datos.condicion === 'credito' && datos.cobradoEnCentavos > 0) {
    throw new CondicionDeVentaInvalida('Un pedido al crédito no cobra al entregar: se abona después.');
  }
  if (datos.cobradoEnCentavos > falta) throw new PagoNoCuadra('Lo cobrado pasa de lo que falta del pedido.');
}
