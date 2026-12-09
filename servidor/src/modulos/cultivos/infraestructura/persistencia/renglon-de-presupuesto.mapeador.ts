import { deCentavos, aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { RenglonDePresupuesto } from '../../dominio/renglon-de-presupuesto.js';
import type { renglonesDePresupuesto } from './presupuesto.tablas.js';

type Fila = typeof renglonesDePresupuesto.$inferSelect;

/** Traduce entre la fila del renglón y la entidad. */
export const mapeadorDeRenglon = {
  aEntidad(fila: Fila): RenglonDePresupuesto {
    const { id, empresaId, monto, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...datos } = fila;
    return RenglonDePresupuesto.reconstruir({
      ...datos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      montoCentavos: aCentavos(monto),
    });
  },

  aFila(renglon: RenglonDePresupuesto): typeof renglonesDePresupuesto.$inferInsert {
    const { id, empresaId, montoCentavos, ...datos } = renglon.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, monto: deCentavos(montoCentavos) };
  },
};
