import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Renglon } from '../../dominio/renglon.js';
import type { renglones } from './renglones.tablas.js';

type Fila = typeof renglones.$inferSelect;

export const mapeadorDeRenglon = {
  aEntidad(fila: Fila): Renglon {
    const { id, empresaId, montoOriginal, claveDeIdempotencia, hashDelContenido, ...guardado } = fila;
    const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos } = guardado;
    return Renglon.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      montoCentavos: aCentavos(montoOriginal),
    });
  },

  aFila(renglon: Renglon): typeof renglones.$inferInsert {
    const { id, empresaId, montoCentavos, ...datos } = renglon.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor, montoOriginal: deCentavos(montoCentavos) };
  },
};
