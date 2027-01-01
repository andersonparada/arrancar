/** El carrito convertido en lo que se manda al servidor. Sin Vue. */
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import type { LineaPedida } from '../servicios/ventas.api';
import type { LineaDelCarrito } from './edicion-de-venta';
import { opcionesPedidas } from './opciones-de-venta';
import { tomasDe } from './por-descargar/reparto-de-lotes';
import { precioDistinto } from './precio-escrito';

/** Cuánto sale de cada lote y de qué productos el lote no está en la lista. */
function lotesPedidosDe({ lotes = [] }: LineaDelCarrito): Pick<LineaPedida, 'lotes' | 'lotesPorRegistrar'> {
  const tomas = lotes
    .filter((eleccion) => !eleccion.fueraDeLista)
    .flatMap(({ productoId, reparto }) => tomasDe(reparto).map((toma) => ({ productoId, ...toma })));
  const fuera = lotes.filter((eleccion) => eleccion.fueraDeLista).map((eleccion) => eleccion.productoId);
  return { ...(tomas.length > 0 ? { lotes: tomas } : {}), ...(fuera.length > 0 ? { lotesPorRegistrar: fuera } : {}) };
}

const opcionesPedidasDe = ({ preparados }: LineaDelCarrito): Pick<LineaPedida, 'opciones'> =>
  preparados?.length ? { opciones: opcionesPedidas(preparados) } : {};

/** El precio se manda solo si se escribió uno distinto del normal. */
function precioPedidoDe(linea: LineaDelCarrito): Pick<LineaPedida, 'precioAlVender'> {
  const centavos = precioDistinto(linea);
  return centavos === null ? {} : { precioAlVender: centavosATexto(centavos) };
}

const montoPedidoDe = ({ montoEnCentavos }: LineaDelCarrito): Pick<LineaPedida, 'monto'> =>
  montoEnCentavos === undefined ? {} : { monto: centavosATexto(montoEnCentavos) };

/** Lo que se manda: producto, cantidad y descuento; el precio, solo el escrito. */
export function lineasPedidas(lineas: readonly LineaDelCarrito[]): LineaPedida[] {
  return lineas.map((linea) => {
    const { productoId, cantidad, descuento, menuId } = linea;
    return {
      productoId,
      ...lotesPedidosDe(linea),
      ...opcionesPedidasDe(linea),
      ...(menuId ? { menuId } : {}),
      ...precioPedidoDe(linea),
      ...montoPedidoDe(linea),
      cantidad: cantidad.trim(),
      descuento: descuento ? { tipo: descuento.tipo, valor: descuento.valor.trim() } : null,
    };
  });
}
