import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { ChequeraDto } from '../../aplicacion/dto/chequera.dto.js';
import { Chequera } from '../../dominio/chequera.js';
import type { chequeras } from './chequeras.tablas.js';

type Fila = typeof chequeras.$inferSelect;
type Conteos = Pick<ChequeraDto, 'cuentaBancariaNombre' | 'disponibles' | 'emitidos' | 'anulados' | 'formatoNombre'>;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeChequera = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ajusteDeFormato, ...campos }: Fila) {
    return Chequera.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
      ajusteDeFormato: ajusteDeFormato as Record<string, unknown>,
    });
  },

  aFila(chequera: Chequera): typeof chequeras.$inferInsert {
    const { id, empresaId, ...datos } = chequera.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto(fila: Fila & Conteos): ChequeraDto {
    const { empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...dto } = fila;
    const { ajusteDeFormato, huellaProbada, probadoPor, probadoEn, ...visible } = dto;
    return { ...visible, tieneAjusteFino: Object.keys(ajusteDeFormato as object).length > 0 };
  },
};
