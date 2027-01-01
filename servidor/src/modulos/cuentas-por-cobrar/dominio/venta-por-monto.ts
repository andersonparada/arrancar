import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { DescuentoSobreElMaximo, VentaInvalida } from './errores-de-ventas.js';
import { importeBruto, montoEnCentavos, porcentajeEnCentesimas } from './importes-de-venta.js';
import type { DescuentoPedido } from './calculo-de-lineas.js';

const CIEN_POR_CIENTO = 10_000n;

/** El mayor importe que cabe en `numeric(14,2)`, en centavos. */
const IMPORTE_MAXIMO = 99_999_999_999_999n;

/**
 * El importe antes de un descuento de porcentaje que, ya descontado, cobra lo pedido: el mayor entre la división hacia
 * abajo y el primero que alcanza el monto. Sale de una fórmula en enteros: acercarse de centavo en centavo no termina
 * cuando el importe pasa de 2^53 y detiene el servidor.
 */
function brutoConPorcentaje(monto: bigint, centesimas: bigint): bigint {
  const queda = CIEN_POR_CIENTO - centesimas;
  const dividido = (monto * CIEN_POR_CIENTO) / queda;
  const primero = (monto * CIEN_POR_CIENTO - CIEN_POR_CIENTO / 2n) / queda + 1n;
  return dividido > primero ? dividido : primero;
}

/** Rechaza, antes de calcular, el porcentaje que pasa del máximo de la empresa. */
function porcentajePermitido(valor: string, maximoEnCentesimas: number): bigint {
  const centesimas = porcentajeEnCentesimas(valor);
  if (centesimas > maximoEnCentesimas) {
    throw new DescuentoSobreElMaximo('El descuento pasa del máximo que permite la empresa.');
  }
  return BigInt(centesimas);
}

function importeAntesDelDescuento(monto: bigint, descuento: DescuentoPedido | null, maximo: number): bigint {
  if (!descuento) return monto;
  if (descuento.tipo === 'monto') return monto + BigInt(montoEnCentavos(descuento.valor, 'Descuento'));
  const centesimas = porcentajePermitido(descuento.valor, maximo);
  // Con el 100 % no hay importe que valga: lo rechaza la regla del descuento.
  return centesimas >= CIEN_POR_CIENTO ? monto : brutoConPorcentaje(monto, centesimas);
}

/** El importe antes del descuento con el que, ya descontado, se cobra exactamente lo pedido. */
function brutoParaCobrar(montoCentavos: number, descuento: DescuentoPedido | null, maximo: number): number {
  const bruto = importeAntesDelDescuento(BigInt(montoCentavos), descuento, maximo);
  if (bruto > IMPORTE_MAXIMO) {
    throw new VentaInvalida('El monto con ese descuento es demasiado grande: baje el monto o el descuento.');
  }
  return Number(bruto);
}

/** La cantidad, en diezmilésimas, más cercana a lo que compra el importe; el medio, hacia arriba. */
const cantidadQueCompra = (brutoCentavos: number, precioCentavos: number): number =>
  Number((BigInt(brutoCentavos) * 20_000n + BigInt(precioCentavos)) / (BigInt(precioCentavos) * 2n));

export interface VentaPorMonto {
  /** Lo que se cobra, como texto con dos decimales. */
  monto: string;
  cantidadEnDiezmilesimas: number;
  precioEnCentavos: number;
  descuento: DescuentoPedido | null;
  /** El mayor descuento que permite la empresa, en centésimas de punto. */
  maximoEnCentesimas: number;
}

/**
 * El importe de una línea vendida por monto («deme Q25 de queso»). La cantidad va con 4 decimales y, con precios de más
 * de Q100, puede que ninguna dé el monto al centavo: entonces la línea guarda su importe aparte.
 * @returns el importe antes del descuento y `importePorMonto`, nulo si cantidad por precio ya da ese importe.
 * @throws VentaInvalida si el monto no alcanza para nada, no cabe en un importe o la cantidad no es la de ese monto al
 * precio que rige.
 * @throws DescuentoSobreElMaximo si el porcentaje pasa del máximo de la empresa.
 */
export function importeDeVentaPorMonto(venta: VentaPorMonto) {
  const { monto, cantidadEnDiezmilesimas, precioEnCentavos, descuento } = venta;
  const cobrar = montoEnCentavos(monto, 'Monto');
  if (cobrar <= 0) throw new VentaInvalida('Escriba un monto mayor que cero.');
  const bruto = brutoParaCobrar(cobrar, descuento, venta.maximoEnCentesimas);
  const esperada = cantidadQueCompra(bruto, precioEnCentavos);
  if (esperada <= 0) throw new VentaInvalida('El monto es demasiado pequeño para ese precio.');
  if (esperada !== cantidadEnDiezmilesimas) {
    throw new VentaInvalida(
      'La cantidad no corresponde al monto con el precio de ahora: recargue la pantalla y escriba el monto otra vez.',
    );
  }
  const justo = importeBruto(precioEnCentavos, cantidadEnDiezmilesimas) === bruto;
  return { bruto, importePorMonto: justo ? null : deCentavos(bruto) };
}
