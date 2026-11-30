import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Inventario, type InventarioId } from '../../dominio/inventario.js';
import type { LineaDeInventario } from '../../dominio/linea-de-inventario.js';
import type { inventarioLineas } from './inventario-lineas.tablas.js';
import type { inventarios } from './inventarios.tablas.js';

type Fila = typeof inventarios.$inferSelect;
type FilaDeLinea = typeof inventarioLineas.$inferSelect;

/** Traduce entre la fila y el inventario; los mapeadores dejan fuera marcas de tiempo y autoría. */
export const mapeadorDeInventario = {
  aEntidad(fila: Fila): Inventario {
    return Inventario.reconstruir({
      id: Identificador.desde(fila.id) as InventarioId,
      empresaId: Identificador.desde(fila.empresaId),
      numero: fila.numero,
      anioDeNumero: fila.anioDeNumero,
      localidadId: fila.localidadId,
      fechaDeInicio: fila.fechaDeInicio,
      estado: fila.estado,
      participantes: fila.participantes,
      observaciones: fila.observaciones,
      cerradoEn: fila.cerradoEn,
      cerradoPor: fila.cerradoPor,
      anuladoEn: fila.anuladoEn,
      anuladoPor: fila.anuladoPor,
      motivoDeAnulacion: fila.motivoDeAnulacion,
    });
  },

  aFila(inventario: Inventario): typeof inventarios.$inferInsert {
    const { id, empresaId, ...datos } = inventario.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

/** Las líneas son simples: la fila y la línea tienen los mismos campos (más la empresa, que pone quien guarda). */
export const mapeadorDeLinea = {
  aLinea(fila: FilaDeLinea): LineaDeInventario {
    const {
      empresaId: _empresaId,
      creadoEn: _c,
      actualizadoEn: _a,
      creadoPor: _cp,
      actualizadoPor: _ap,
      ...linea
    } = fila;
    return linea;
  },

  aFila(linea: LineaDeInventario, empresaId: string): typeof inventarioLineas.$inferInsert {
    return { ...linea, empresaId };
  },
};
