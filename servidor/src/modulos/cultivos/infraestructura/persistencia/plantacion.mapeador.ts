import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { Plantacion } from '../../dominio/plantacion.js';
import type { ParcelaDePlantacion } from '../../dominio/parcelas-de-siembra.js';
import { centesimasATexto, textoACentesimas } from '../../dominio/superficie.js';
import type { parcelasDePlantaciones, plantaciones } from './plantaciones.tablas.js';

type FilaDePlantacion = typeof plantaciones.$inferSelect;
type FilaDeParcela = typeof parcelasDePlantaciones.$inferSelect;

/** Traduce entre las filas de una plantación y de sus parcelas y la entidad. */
export const mapeadorDePlantacion = {
  aEntidad(fila: FilaDePlantacion, parcelas: readonly FilaDeParcela[]): Plantacion {
    const { id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...datos } = fila;
    return Plantacion.reconstruir({
      ...datos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      parcelas: parcelas.map(({ parcelaId, superficieM2 }) => ({
        parcelaId,
        superficieCentesimas: textoACentesimas(superficieM2),
      })),
    });
  },

  aFila(plantacion: Plantacion): typeof plantaciones.$inferInsert {
    const { parcelas: _parcelas, id, empresaId, ...datos } = plantacion.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  parcelaAFila(plantacion: Plantacion, parcela: ParcelaDePlantacion): typeof parcelasDePlantaciones.$inferInsert {
    const { id, empresaId, localidadId } = plantacion.instantanea();
    return {
      plantacionId: id.valor,
      empresaId: empresaId.valor,
      localidadId,
      parcelaId: parcela.parcelaId,
      superficieM2: centesimasATexto(parcela.superficieCentesimas),
    };
  },
};
