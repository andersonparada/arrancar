import { DescuentoSobreElMaximo } from './errores-de-ventas.js';
import { montoEnCentavos, pasaDelPorcentaje, porcentajeDe, porcentajeEnCentesimas } from './importes-de-venta.js';
import type { CalculoDeVenta, DescuentoPedido, TopesDeDescuento } from './calculo-de-lineas.js';

/** El descuento de una línea, en centavos, y si pasa del tope sin permiso; rechaza lo que pasa del máximo o deja el total en cero. */
export function descuentoDeLinea(pedido: DescuentoPedido | null, bruto: number, topes: TopesDeDescuento) {
  if (!pedido) return { enCentavos: 0, sobreElTope: false };
  const enCentavos =
    pedido.tipo === 'monto'
      ? montoEnCentavos(pedido.valor, 'Descuento')
      : porcentajeDe(bruto, porcentajeEnCentesimas(pedido.valor));
  if (enCentavos >= bruto) throw new DescuentoSobreElMaximo('El descuento no puede dejar la línea sin total.');
  if (pasaDelPorcentaje(enCentavos, bruto, topes.maximoEnCentesimas)) {
    throw new DescuentoSobreElMaximo('El descuento pasa del máximo que permite la empresa.');
  }
  return { enCentavos, sobreElTope: pasaDelPorcentaje(enCentavos, bruto, topes.sinPermisoEnCentesimas) };
}

export interface LineaArmada {
  bruto: number;
  descuento: number;
  sobreElTope: boolean;
  rebaja: { enCentavos: number; sobreElTope: boolean };
}

/** Los totales de la venta y lo que de ellos pasa del tope sin permiso. */
export function sumas(armadas: readonly LineaArmada[]): Omit<CalculoDeVenta, 'lineas'> {
  const suma = (de: (armada: LineaArmada) => number) => armadas.reduce((total, armada) => total + de(armada), 0);
  const subtotal = suma((a) => a.bruto);
  const descuento = suma((a) => a.descuento);
  return {
    subtotalEnCentavos: subtotal,
    descuentoEnCentavos: descuento,
    totalEnCentavos: subtotal - descuento,
    descuentoSobreElTopeEnCentavos: suma((a) => (a.sobreElTope ? a.descuento : 0)),
    rebajaEnCentavos: suma((a) => a.rebaja.enCentavos),
    rebajaSobreElTopeEnCentavos: suma((a) => (a.rebaja.sobreElTope ? a.rebaja.enCentavos : 0)),
  };
}
