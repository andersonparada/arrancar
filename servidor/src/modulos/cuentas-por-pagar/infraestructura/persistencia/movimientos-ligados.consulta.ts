import { asc, eq, sql } from 'drizzle-orm';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoDeUnMovimiento } from '../../dominio/pagos-que-ligan.js';
import { numeroDelPago } from '../../dominio/pagos.js';
import { pagos } from './pagos.tablas.js';

/**
 * Los pagos de esos movimientos de Bancos, en una sola consulta (la transacción en curso limita a la empresa). Los ids
 * van en un solo arreglo: un parámetro por movimiento no cabe en el protocolo pasados los 65,535.
 */
export async function pagosDeLosMovimientos(movimientoIds: readonly string[]): Promise<PagoDeUnMovimiento[]> {
  const filas = await transaccionEnCurso()
    .select({
      movimientoId: pagos.movimientoId,
      pagoId: pagos.id,
      numero: pagos.numero,
      anioDeNumero: pagos.anioDeNumero,
      forma: pagos.forma,
      estado: pagos.estado,
      monto: pagos.monto,
      montoDelMovimiento: movimientos.monto,
    })
    .from(pagos)
    .innerJoin(movimientos, eq(movimientos.id, pagos.movimientoId))
    .where(sql`${pagos.movimientoId} = any(${sql.param([...movimientoIds])}::uuid[])`)
    .orderBy(asc(pagos.anioDeNumero), asc(pagos.numero));
  return filas.map(({ movimientoId, numero, anioDeNumero, monto, montoDelMovimiento, ...fila }) => ({
    ...fila,
    movimientoId: movimientoId!,
    numero: numeroDelPago(numero, anioDeNumero),
    montoCentavos: aCentavos(monto),
    movimientoCentavos: aCentavos(montoDelMovimiento),
  }));
}
