import { asc, eq, sql } from 'drizzle-orm';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DecisionQueCita, PagoDeUnMovimiento } from '../../dominio/pagos-que-ligan.js';
import { numeroDelPago } from '../../dominio/pagos.js';
import { chequesDeAperturaAnulados } from './cheques-de-apertura-anulados.tablas.js';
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

/** Las decisiones de la bandeja cuyo pago sustituto es alguno de esos movimientos. */
export async function decisionesQueCitan(movimientoIds: readonly string[]): Promise<DecisionQueCita[]> {
  const tabla = chequesDeAperturaAnulados;
  const filas = await transaccionEnCurso()
    .select({ movimientoId: tabla.movimientoDePagoId, estado: tabla.estado })
    .from(tabla)
    .where(sql`${tabla.movimientoDePagoId} = any(${sql.param([...movimientoIds])}::uuid[])`);
  return filas.map(({ movimientoId, estado }) => ({ movimientoId: movimientoId!, vigente: estado === 'vigente' }));
}

/**
 * De esos movimientos que generó Cuentas por pagar, los que no se anulan desde Bancos: el pago sustituto de una decisión
 * vigente y el cheque o la nota de un retiro liquidado o con pagos vigentes.
 */
export async function movimientosDePagarQueNoSeAnulan(movimientoIds: readonly string[]): Promise<string[]> {
  if (movimientoIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<{ id: string }>(
    sql`select pedido.id::text as id from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where exists (select 1 from cuentas_por_pagar.cheques_de_apertura_anulados d
                  where d.movimiento_de_pago_id = pedido.id and d.estado = 'vigente')
            or exists (select 1 from cuentas_por_pagar.retiros_de_efectivo r
                  where r.movimiento_id = pedido.id and (r.estado = 'liquidado' or (r.estado = 'abierto'
                    and exists (select 1 from cuentas_por_pagar.pagos p
                          where p.retiro_id = r.id and p.estado = 'vigente'))))`,
  );
  return rows.map((fila) => fila.id);
}
