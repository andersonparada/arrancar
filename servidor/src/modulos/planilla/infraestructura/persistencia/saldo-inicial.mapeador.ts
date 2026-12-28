import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { SaldoInicialDto } from '../../aplicacion/dto/saldo-inicial.dto.js';
import { SaldoInicial } from '../../dominio/saldo-inicial.js';
import type { saldosIniciales } from './saldos-iniciales.tablas.js';

type Fila = typeof saldosIniciales.$inferSelect;
type FilaConPersona = Fila & {
  trabajadorNombre: string;
  trabajadorCodigo: string;
  fechaDeInicioDeLaRelacion: string;
  antiguedadDesde: string;
};

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeSaldoInicial = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): SaldoInicial {
    return SaldoInicial.reconstruir({
      ...campos,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(saldo: SaldoInicial): typeof saldosIniciales.$inferInsert {
    const { id, empresaId, ...datos } = saldo.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    localidadId,
    grupoDePagoId,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    ...dto
  }: FilaConPersona): SaldoInicialDto {
    return dto;
  },
};
