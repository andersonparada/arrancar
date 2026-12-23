import { and, eq, gte, inArray, isNull, lte, ne, type SQL } from 'drizzle-orm';
import type { FiltroDeMovimientos } from '../../aplicacion/dto/movimiento.dto.js';
import { movimientos } from './movimientos.tablas.js';

/** Los movimientos vigentes de una cuenta, sin contar uno (el que se corrige). */
export const vigentesDe = (cuentaBancariaId: string, excluir?: string, ...mas: SQL[]) =>
  and(
    eq(movimientos.cuentaBancariaId, cuentaBancariaId),
    isNull(movimientos.anuladoEn),
    excluir ? ne(movimientos.id, excluir) : undefined,
    ...mas,
  );

/** El saldo «principal» de la cuenta (el del banco al corte o el global de antes): el que fija desde qué fecha se mueve. */
export const enLaPartePrincipal = inArray(movimientos.parteDeApertura, ['saldo_del_banco', 'saldo_global']);

const condicionDeLaClase = (clase: FiltroDeMovimientos['clase']) => {
  if (clase === 'saldosIniciales') return enLaPartePrincipal;
  if (clase === 'notas')
    return and(
      ne(movimientos.tipo, 'cheque'),
      eq(movimientos.saldoInicial, false),
      isNull(movimientos.transferenciaId),
    );
  return undefined;
};

export const condicionesDe = ({ cuentaBancariaId, desde, hasta, clase, conceptoId }: FiltroDeMovimientos) =>
  and(
    conceptoId ? eq(movimientos.conceptoId, conceptoId) : undefined,
    cuentaBancariaId ? eq(movimientos.cuentaBancariaId, cuentaBancariaId) : undefined,
    desde ? gte(movimientos.fecha, desde) : undefined,
    hasta ? lte(movimientos.fecha, hasta) : undefined,
    condicionDeLaClase(clase),
  );
