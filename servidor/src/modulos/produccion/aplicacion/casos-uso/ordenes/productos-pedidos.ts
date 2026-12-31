import { aCantidad } from '../../../dominio/decimales.js';
import { LoteMalEscrito } from '../../../dominio/errores-de-orden.js';
import type { ProductoSolicitado, SolicitudDeOrden } from '../../dto/orden.dto.js';
import type { VersionDto } from '../../dto/receta.dto.js';
import type { ProductoPedido } from './lote-preparado.js';

/** Con varios productos, las cantidades van por producto: lo general no se escribe. */
function exigirSinCantidadesGenerales(solicitud: SolicitudDeOrden): void {
  const { cantidadPreparada, cantidadProducida, cantidadDanada, causaDelDanado, venceEl } = solicitud;
  const escritas = [cantidadPreparada, cantidadProducida, causaDelDanado, venceEl].some((valor) => valor !== null);
  if (escritas || aCantidad(cantidadDanada) > 0n) {
    throw new LoteMalEscrito('En una receta de varios productos, las cantidades van en cada producto.');
  }
}

/** La unidad, la clase y los días de vida: los de la receta, o lo escrito para lo que no está en ella. */
function segunLaReceta({ articuloId, unidadId, clase }: ProductoSolicitado, version: VersionDto) {
  const deReceta = version.productos.find((p) => p.articuloId === articuloId);
  if (deReceta) {
    return { unidadId: unidadId ?? deReceta.unidadId, clase: deReceta.clase, diasDeVida: deReceta.diasDeVida };
  }
  return { unidadId, clase: clase ?? ('principal' as const), diasDeVida: null };
}

function pedidoDe(producto: ProductoSolicitado, version: VersionDto): ProductoPedido {
  const { articuloId, causaDelDanado: causa, venceEl } = producto;
  return {
    ...{ articuloId, causa, venceEl },
    ...segunLaReceta(producto, version),
    buena: aCantidad(producto.cantidadBuena),
    danada: aCantidad(producto.cantidadDanada),
  };
}

function revisar(solicitud: SolicitudDeOrden, pedidos: readonly ProductoPedido[]): void {
  const ids = pedidos.map((p) => p.articuloId);
  if (new Set(ids).size !== ids.length) throw new LoteMalEscrito('Un producto está repetido.');
  const insumos = new Set(solicitud.consumos.map((c) => c.articuloId));
  if (ids.some((id) => insumos.has(id))) {
    throw new LoteMalEscrito('Lo que sale de un lote no puede ser a la vez uno de sus ingredientes.');
  }
  if (pedidos.some((p) => p.danada > 0n && !p.causa)) throw new LoteMalEscrito('Diga por qué se dañó el producto.');
  const usoAlgo = solicitud.consumos.some((c) => aCantidad(c.usada) > 0n);
  if ((usoAlgo || pedidos.length) && !pedidos.some((p) => p.clase === 'principal')) {
    throw new LoteMalEscrito('Anote al menos un producto principal.');
  }
}

/** Lo que salió de un lote de varios productos: lo que quedó en cero no salió. */
export function productosPedidos(solicitud: SolicitudDeOrden, version: VersionDto): ProductoPedido[] {
  exigirSinCantidadesGenerales(solicitud);
  const pedidos = (solicitud.productos ?? [])
    .map((producto) => pedidoDe(producto, version))
    .filter((pedido) => pedido.buena + pedido.danada > 0n);
  revisar(solicitud, pedidos);
  return pedidos;
}
