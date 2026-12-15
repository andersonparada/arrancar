import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Conteo } from '../../dominio/conteo.js';
import type { LineaDeConteo } from '../../dominio/diferencias-de-conteo.js';
import type { conteos, lineasDeConteo } from './conteos.tablas.js';

type FilaDeConteo = typeof conteos.$inferSelect;
type FilaDeLinea = typeof lineasDeConteo.$inferSelect;

/** Traduce entre las filas de las tablas y las entidades; lo que ve la pantalla lo arman las consultas. */
export const mapeadorDeConteo = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: FilaDeConteo): Conteo {
    return Conteo.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(conteo: Conteo): typeof conteos.$inferInsert {
    const { id, empresaId, ...datos } = conteo.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aLinea({ parcelaId, especie, loteId, categoria, propiedad, cabezasContadas, cabezasEnSistema }: FilaDeLinea) {
    const linea: LineaDeConteo = {
      parcelaId,
      especie,
      loteId,
      categoria,
      propiedad,
      cabezasContadas,
      cabezasEnSistema,
    };
    return linea;
  },

  aFilaDeLinea(conteo: Conteo, linea: LineaDeConteo): typeof lineasDeConteo.$inferInsert {
    const { id, empresaId, localidadId } = conteo.instantanea();
    return { ...linea, conteoId: id.valor, empresaId: empresaId.valor, localidadId };
  },
};
