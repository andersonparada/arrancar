import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Baja } from '../../dominio/baja.js';
import { Compra } from '../../dominio/compra.js';
import { Venta } from '../../dominio/venta.js';
import type { bajas } from './bajas.tablas.js';
import type { compras } from './compras.tablas.js';
import type { ventas } from './ventas.tablas.js';

type FilaDeCompra = typeof compras.$inferSelect;
type FilaDeVenta = typeof ventas.$inferSelect;
type FilaDeBaja = typeof bajas.$inferSelect;

/** Traduce entre la fila de `compras` y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeCompra = {
  aEntidad({ id, empresaId, ...fila }: FilaDeCompra): Compra {
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...propias } = fila;
    return Compra.reconstruir({
      ...propias,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(compra: Compra): typeof compras.$inferInsert {
    const { id, empresaId, ...datos } = compra.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

/** Traduce entre la fila de `ventas` y la entidad. */
export const mapeadorDeVenta = {
  aEntidad({ id, empresaId, ...fila }: FilaDeVenta): Venta {
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...propias } = fila;
    return Venta.reconstruir({
      ...propias,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(venta: Venta): typeof ventas.$inferInsert {
    const { id, empresaId, ...datos } = venta.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};

/** Traduce entre la fila de `bajas` y la entidad. */
export const mapeadorDeBaja = {
  aEntidad({ id, empresaId, ...fila }: FilaDeBaja): Baja {
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...propias } = fila;
    return Baja.reconstruir({
      ...propias,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(baja: Baja): typeof bajas.$inferInsert {
    const { id, empresaId, ...datos } = baja.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};
