import { aDiezmilesimas, deDiezmilesimas, enProporcion } from './cantidades.js';
import { OrdenInvalida } from './errores.js';
import type { DestinoDelCosto, CombustiblePedido } from './linea-de-orden.js';

/** Lo que se dice de una línea al recibir. */
export interface LineaRecibida {
  lineaDeOrdenId: string;
  cantidad: string;
  /** Lo que se devolvió en la puerta: no cuenta como recibido. */
  cantidadRechazada: string;
}

/** Lo de la línea de la orden que hace falta para recibirla. */
export interface LineaPorRecibir {
  id: string;
  articuloId: string | null;
  unidadId: string | null;
  destinoDelCosto: DestinoDelCosto;
  cantidad: string;
  precioUnitario: string | null;
  montoEstimado: string | null;
  precioConIva: boolean;
  exento: boolean;
  combustible: CombustiblePedido | null;
}

/** Entra a una bodega solo un producto del catálogo pedido para bodega; lo demás queda como recibido. */
export const entraABodega = (linea: Pick<LineaPorRecibir, 'articuloId' | 'destinoDelCosto'>): boolean =>
  linea.destinoDelCosto === 'inventario' && linea.articuloId !== null;

/**
 * Cada renglón es de la orden, una sola vez y con cantidad mayor que cero. Se permite recibir de más: es lo que pasó.
 * @throws OrdenInvalida.
 */
export function emparejarLineas<Linea extends LineaPorRecibir, Recibida extends LineaRecibida>(
  deLaOrden: readonly Linea[],
  recibidas: readonly Recibida[],
): { linea: Linea; recibida: Recibida }[] {
  if (recibidas.length === 0) throw new OrdenInvalida('Escriba cuánto llegó de al menos una cosa.');
  const porId = new Map(deLaOrden.map((linea) => [linea.id, linea]));
  return recibidas.map((recibida) => {
    const linea = porId.get(recibida.lineaDeOrdenId);
    if (!linea) throw new OrdenInvalida('Una de las cosas ya no está en la orden: vuelva a abrirla.');
    porId.delete(linea.id);
    if (aDiezmilesimas(recibida.cantidad) <= 0n) throw new OrdenInvalida('La cantidad debe ser mayor que cero.');
    if (aDiezmilesimas(recibida.cantidadRechazada) < 0n) throw new OrdenInvalida('Lo rechazado no puede ser negativo.');
    return { linea, recibida };
  });
}

const CENTAVO = 100_000_000n;
const aMillonesimas = (texto: string): bigint => {
  const [enteros = '0', fraccion = ''] = texto.split('.');
  return BigInt(enteros + fraccion.padEnd(6, '0').slice(0, 6));
};

/** Los centavos que se espera pagar por lo recibido, según el precio pactado o lo calculado; nulo sin ninguno. */
function montoEnCentavos(linea: LineaPorRecibir, cantidad: bigint): bigint | null {
  if (linea.precioUnitario !== null) return (cantidad * aMillonesimas(linea.precioUnitario) + CENTAVO / 2n) / CENTAVO;
  if (linea.montoEstimado === null) return null;
  const [enteros = '0', fraccion = ''] = linea.montoEstimado.split('.');
  const estimado = BigInt(enteros + fraccion.padEnd(2, '0').slice(0, 2));
  return enProporcion(estimado, cantidad, aDiezmilesimas(linea.cantidad));
}

export interface PrecioDeLoRecibido {
  monto: string;
  precioConIva: boolean;
  exento: boolean;
  combustible: CombustiblePedido | null;
}

function combustibleDe(linea: LineaPorRecibir, cantidad: bigint): CombustiblePedido | null {
  if (!linea.combustible) return null;
  // Los galones de la orden tienen tres decimales; se reparten en la misma proporción que la cantidad.
  const galones = aDiezmilesimas(linea.combustible.galones);
  const parte = enProporcion(galones, cantidad, aDiezmilesimas(linea.cantidad));
  return { combustibleId: linea.combustible.combustibleId, galones: deDiezmilesimas(parte) };
}

/** El precio de la orden para lo que llegó, como lo diría el vale. */
export function precioDeLoRecibido(linea: LineaPorRecibir, cantidadRecibida: string): PrecioDeLoRecibido | null {
  const cantidad = aDiezmilesimas(cantidadRecibida);
  const centavos = montoEnCentavos(linea, cantidad);
  if (centavos === null || centavos <= 0n) return null;
  const texto = centavos.toString().padStart(3, '0');
  return {
    monto: `${texto.slice(0, -2)}.${texto.slice(-2)}`,
    precioConIva: linea.precioConIva,
    exento: linea.exento,
    combustible: combustibleDe(linea, cantidad),
  };
}
