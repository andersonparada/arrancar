import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { CuentaBancariaDto } from '../../aplicacion/dto/cuenta-bancaria.dto.js';
import { CuentaBancaria } from '../../dominio/cuenta-bancaria.js';
import type { cuentasBancarias } from './cuentas-bancarias.tablas.js';

type Fila = typeof cuentasBancarias.$inferSelect;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeCuentaBancaria = {
  aEntidad({ id, empresaId, creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...campos }: Fila): CuentaBancaria {
    // Los datos de la tarjeta de crédito entran a la entidad y al DTO en TC-2.
    const { limiteDeCredito, diaDeCorte, diasParaPagar, ultimos4, tarjetaPrincipalId, ...propias } = campos;
    return CuentaBancaria.reconstruir({
      ...propias,
      id: Identificador.desde(id),
      empresaId: Identificador.desde(empresaId),
    });
  },

  aFila(cuentaBancaria: CuentaBancaria): typeof cuentasBancarias.$inferInsert {
    const { id, empresaId, ...datos } = cuentaBancaria.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto({
    empresaId,
    numeroNormalizado,
    creadoEn,
    actualizadoEn,
    creadoPor,
    actualizadoPor,
    limiteDeCredito,
    diaDeCorte,
    diasParaPagar,
    ultimos4,
    tarjetaPrincipalId,
    ...dto
  }: Fila & Pick<CuentaBancariaDto, 'bancoNombre' | 'saldo'>): CuentaBancariaDto {
    return dto;
  },
};
