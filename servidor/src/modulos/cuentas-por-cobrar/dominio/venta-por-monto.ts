import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import { VentaInvalida } from './errores-de-ventas.js';
import { importeBruto, montoEnCentavos, porcentajeDe, porcentajeEnCentesimas } from './importes-de-venta.js';
import type { DescuentoPedido } from './calculo-de-lineas.js';

const CIEN_POR_CIENTO = 10_000;

/** El importe antes del descuento con el que, ya descontado, se cobra exactamente lo pedido. */
function brutoParaCobrar(montoCentavos: number, descuento: DescuentoPedido | null): number {
  if (!descuento) return montoCentavos;
  if (descuento.tipo === 'monto') return montoCentavos + montoEnCentavos(descuento.valor, 'Descuento');
  const centesimas = porcentajeEnCentesimas(descuento.valor);
  if (centesimas >= CIEN_POR_CIENTO) return montoCentavos;
  // Lo cobrado sube de cero en cero o de uno en uno con el importe: siempre hay uno que da justo lo pedido.
  const cobrado = (bruto: number) => bruto - porcentajeDe(bruto, centesimas);
  let bruto = Number((BigInt(montoCentavos) * 10_000n) / BigInt(CIEN_POR_CIENTO - centesimas));
  while (cobrado(bruto) > montoCentavos) bruto -= 1;
  while (cobrado(bruto) < montoCentavos) bruto += 1;
  return bruto;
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
}

/**
 * El importe de una línea vendida por monto («deme Q25 de queso»). La cantidad va con 4 decimales y, con precios de más
 * de Q100, puede que ninguna dé el monto al centavo: entonces la línea guarda su importe aparte.
 * @returns el importe antes del descuento y `importePorMonto`, nulo si cantidad por precio ya da ese importe.
 * @throws VentaInvalida si el monto no alcanza para nada o la cantidad no es la de ese monto al precio que rige.
 */
export function importeDeVentaPorMonto({ monto, cantidadEnDiezmilesimas, precioEnCentavos, descuento }: VentaPorMonto) {
  const cobrar = montoEnCentavos(monto, 'Monto');
  if (cobrar <= 0) throw new VentaInvalida('Escriba un monto mayor que cero.');
  const bruto = brutoParaCobrar(cobrar, descuento);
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
