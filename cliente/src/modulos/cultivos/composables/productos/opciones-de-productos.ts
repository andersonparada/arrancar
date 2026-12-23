import type { ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import type { Destino } from '../../servicios/destinos.api';

/** Una opción de un selector de la ventana de productos. */
export interface OpcionDeProducto {
  valor: string | null;
  texto: string;
}

const porTexto = (a: OpcionDeProducto, b: OpcionDeProducto) =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

/** Lo que un producto ya guardado tiene elegido: se sigue viendo con su nombre aunque esté inactivo. */
export interface ElegidoEnProducto {
  articuloId: string | null;
  destinoId: string | null;
}

/**
 * Lo que se elige en la ventana: los artículos activos de tipo producto terminado y los destinos activos, por nombre, más
 * los inactivos que algún producto guardado ya usa.
 */
export function opcionesDeProductos(
  articulos: readonly ArticuloParaProducto[],
  destinos: readonly Destino[],
  guardados: readonly ElegidoEnProducto[] = [],
) {
  const enUso = new Set(guardados.flatMap(({ articuloId, destinoId }) => [articuloId, destinoId]));
  const conEstado = (texto: string, activo: boolean) => (activo ? texto : `${texto} (inactivo)`);
  return {
    articulos: articulos
      .filter((a) => enUso.has(a.id) || (a.activo && a.tipoDeInventario === 'producto_terminado'))
      .map((a) => ({ valor: a.id as string | null, texto: conEstado(`${a.nombre} (${a.codigo})`, a.activo) }))
      .sort(porTexto),
    destinos: [
      { valor: null as string | null, texto: 'Cualquier destino' },
      ...destinos
        .filter((destino) => destino.activo || enUso.has(destino.id))
        .map((d) => ({ valor: d.id as string | null, texto: conEstado(d.nombre, d.activo) }))
        .sort(porTexto),
    ],
  };
}
