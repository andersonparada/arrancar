import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ComponenteDeComboDto, ProductoDto } from '../../aplicacion/dto/producto.dto.js';
import { Producto, type ComponenteDeCombo } from '../../dominio/producto.js';
import type { componentesDeCombo } from './combos-y-menus.tablas.js';
import type { productos } from './productos.tablas.js';

type Fila = typeof productos.$inferSelect;
type FilaDeComponente = typeof componentesDeCombo.$inferSelect;

/** Los nombres que la pantalla muestra junto a lo que el producto referencia. */
export interface NombresDeProducto {
  articuloNombre: string | null;
  conceptoDeIngresoNombre: string | null;
}

/** Los componentes de un combo, ordenados por producto para que la lista no cambie de orden. */
export const aComponentes = (filas: readonly FilaDeComponente[]): ComponenteDeCombo[] =>
  filas.map(({ productoId, cantidad }) => ({ productoId, cantidad }));

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeProducto = {
  aEntidad(fila: Fila, componentes: readonly FilaDeComponente[]): Producto {
    return Producto.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      nombre: fila.nombre,
      codigo: fila.codigo,
      tipo: fila.tipo,
      articuloId: fila.articuloId,
      descarga: fila.descarga,
      precio: fila.precio,
      categoriaDeVenta: fila.categoriaDeVenta,
      conceptoDeIngresoId: fila.conceptoDeIngresoId,
      claseFiscal: fila.claseFiscal,
      escenarioDeExencion: fila.escenarioDeExencion,
      activo: fila.activo,
      precioAlVender: fila.precioAlVender,
      fueraDeBodega: fila.fueraDeBodega,
      componentes: aComponentes(componentes),
    });
  },

  aFila(producto: Producto): typeof productos.$inferInsert {
    const { id, empresaId, componentes, ...datos } = producto.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto(fila: Fila & NombresDeProducto, componentes: ComponenteDeComboDto[]): ProductoDto {
    return {
      id: fila.id,
      nombre: fila.nombre,
      codigo: fila.codigo,
      tipo: fila.tipo,
      articuloId: fila.articuloId,
      articuloNombre: fila.articuloNombre,
      descarga: fila.descarga,
      precio: fila.precio,
      categoriaDeVenta: fila.categoriaDeVenta,
      conceptoDeIngresoId: fila.conceptoDeIngresoId,
      conceptoDeIngresoNombre: fila.conceptoDeIngresoNombre,
      claseFiscal: fila.claseFiscal,
      escenarioDeExencion: fila.escenarioDeExencion,
      activo: fila.activo,
      precioAlVender: fila.precioAlVender,
      fueraDeBodega: fila.fueraDeBodega,
      componentes,
    };
  },
};
