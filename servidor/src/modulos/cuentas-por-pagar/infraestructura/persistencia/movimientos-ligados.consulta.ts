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

/** Las mismas condiciones por las que se rechaza anular un pago (`PagoCobrado`) o un retiro (`RetiroCobrado`). */
const esDeUnCobrado = sql`exists (select 1 from bancos.movimientos m
   where m.id = pedido.id and m.conciliacion_id is not null
     and (exists (select 1 from cuentas_por_pagar.pagos p where p.movimiento_id = m.id and p.estado = 'vigente'
                    and p.forma in ('cheque', 'nota_de_debito', 'cheque_de_apertura', 'tarjeta'))
       or exists (select 1 from cuentas_por_pagar.retiros_de_efectivo r
                    where r.movimiento_id = m.id and r.estado = 'abierto')))`;

/** El pago sustituto de una decisión vigente y el cheque o la nota de un retiro liquidado o con pagos vigentes. */
const respaldaAlgoEnPie = sql`exists (select 1 from cuentas_por_pagar.cheques_de_apertura_anulados d
          where d.movimiento_de_pago_id = pedido.id and d.estado = 'vigente')
   or exists (select 1 from cuentas_por_pagar.retiros_de_efectivo r
          where r.movimiento_id = pedido.id and (r.estado = 'liquidado' or (r.estado = 'abierto'
            and exists (select 1 from cuentas_por_pagar.pagos p
                  where p.retiro_id = r.id and p.estado = 'vigente'))))`;

/** Los movimientos que generó Cuentas por pagar y no se anulan, según por qué; cada uno sale en una sola lista. */
export interface MovimientosQueNoSeAnulan {
  cobrados: string[];
  enPie: string[];
}

export async function movimientosDePagarQueNoSeAnulan(
  movimientoIds: readonly string[],
): Promise<MovimientosQueNoSeAnulan> {
  if (movimientoIds.length === 0) return { cobrados: [], enPie: [] };
  const { rows } = await transaccionEnCurso().execute<{ id: string; cobrado: boolean }>(
    sql`select pedido.id::text as id, ${esDeUnCobrado} as cobrado
          from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where ${esDeUnCobrado} or ${respaldaAlgoEnPie}`,
  );
  return {
    cobrados: rows.filter(({ cobrado }) => cobrado).map((fila) => fila.id),
    enPie: rows.filter(({ cobrado }) => !cobrado).map((fila) => fila.id),
  };
}
