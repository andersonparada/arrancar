import type { ArticuloParaProducto } from '../../servicios/articulos-para-productos.api';
import type { Destino } from '../../servicios/destinos.api';

/** Una opción de un selector de la ventana de productos. */
export interface OpcionDeProducto {
  valor: string | null;
  texto: string;
}

const porTexto = (a: OpcionDeProducto, b: OpcionDeProducto) =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

/** Lo que se elige en la ventana: los artículos activos de tipo producto terminado y los destinos activos, por nombre. */
export function opcionesDeProductos(articulos: readonly ArticuloParaProducto[], destinos: readonly Destino[]) {
  return {
    articulos: articulos
      .filter((articulo) => articulo.activo && articulo.tipoDeInventario === 'producto_terminado')
      .map((articulo) => ({
        valor: articulo.id as string | null,
        texto: `${articulo.nombre} (${articulo.codigo})`,
      }))
      .sort(porTexto),
    destinos: [
      { valor: null as string | null, texto: 'Cualquier destino' },
      ...destinos
        .filter((destino) => destino.activo)
        .map((destino) => ({ valor: destino.id as string | null, texto: destino.nombre }))
        .sort(porTexto),
    ],
  };
}
