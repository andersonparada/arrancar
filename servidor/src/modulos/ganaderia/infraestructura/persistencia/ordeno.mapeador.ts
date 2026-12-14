import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { ControlLechero } from '../../dominio/control-lechero.js';
import { Ordeno, type EntregaDeLeche } from '../../dominio/ordeno.js';
import type { controlesLecheros } from './controles-lecheros.tablas.js';
import type { entregasDeLeche, ordenos } from './ordenos.tablas.js';

type FilaDeOrdeno = typeof ordenos.$inferSelect;
type FilaDeEntrega = typeof entregasDeLeche.$inferSelect;
type FilaDeControl = typeof controlesLecheros.$inferSelect;

const entregaDe = ({ compradorId, comprador, litros, referencia }: FilaDeEntrega): EntregaDeLeche => ({
  compradorId,
  comprador,
  litros,
  referencia,
});

/** Traduce entre las filas de `ordenos` y `entregas_de_leche` y la entidad; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeOrdeno = {
  aEntidad(
    { id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: FilaDeOrdeno,
    entregas: FilaDeEntrega[],
  ): Ordeno {
    return Ordeno.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      entregas: entregas.map(entregaDe),
    });
  },

  aFila(ordeno: Ordeno): typeof ordenos.$inferInsert {
    const { id, empresaId, entregas: _entregas, ...datos } = ordeno.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aFilasDeEntregas(ordeno: Ordeno): (typeof entregasDeLeche.$inferInsert)[] {
    const { id, empresaId, entregas } = ordeno.instantanea();
    return entregas.map((entrega) => ({ ...entrega, ordenoId: id.valor, empresaId: empresaId.valor }));
  },
};

export const mapeadorDeControlLechero = {
  aEntidad({
    id,
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...campos
  }: FilaDeControl): ControlLechero {
    return ControlLechero.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(control: ControlLechero): typeof controlesLecheros.$inferInsert {
    const { id, empresaId, ...datos } = control.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },
};
