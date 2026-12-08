import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ChequeraDto } from '../../aplicacion/dto/chequera.dto.js';
import { Chequera } from '../../dominio/chequera.js';
import type { chequeras } from './chequeras.tablas.js';

type Fila = typeof chequeras.$inferSelect;
type Conteos = Pick<ChequeraDto, 'cuentaBancariaNombre' | 'disponibles' | 'emitidos' | 'anulados' | 'formatoNombre'>;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeChequera = {
  aEntidad({
    id,
    empresaId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    versionDePlantilla,
    ajusteDeFormato,
    huellaProbada,
    probadoPor,
    probadoEn,
    ...campos
  }: Fila): Chequera {
    return Chequera.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(chequera: Chequera): typeof chequeras.$inferInsert {
    const { id, empresaId, ...datos } = chequera.instantanea();
    // Hasta IC-15 la única versión que existe es la 1; el servidor la fija, nunca el cuerpo.
    const versionDePlantilla = datos.plantillaDeCheque ? 1 : null;
    return { ...datos, id: id.valor, empresaId: empresaId.valor, versionDePlantilla };
  },

  aDto(fila: Fila & Conteos): ChequeraDto {
    const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto } = fila;
    const { versionDePlantilla, ajusteDeFormato, huellaProbada, probadoPor, probadoEn, ...visible } = dto;
    return visible;
  },
};
