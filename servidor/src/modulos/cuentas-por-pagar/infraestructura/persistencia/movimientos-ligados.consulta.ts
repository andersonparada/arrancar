import { asc, eq, sql } from 'drizzle-orm';
import { movimientos } from '../../../bancos/infraestructura/persistencia/movimientos.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { DecisionQueCita, PagoDeUnMovimiento } from '../../dominio/pagos-que-ligan.js';
import { numeroDelPago } from '../../dominio/pagos.js';
import type { RetiroDeUnMovimiento } from '../../dominio/retiros-que-ligan.js';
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

/** La misma condición por la que se rechaza anular un pago (`PagoCobrado`). */
const esDeUnCobrado = sql`exists (select 1 from bancos.movimientos m
   where m.id = pedido.id and m.conciliacion_id is not null
     and exists (select 1 from cuentas_por_pagar.pagos p where p.movimiento_id = m.id and p.estado = 'vigente'
                    and p.forma in ('cheque', 'nota_de_debito', 'cheque_de_apertura', 'tarjeta')))`;

const esPagoSustituto = sql`exists (select 1 from cuentas_por_pagar.cheques_de_apertura_anulados d
          where d.movimiento_de_pago_id = pedido.id and d.estado = 'vigente')`;

/** Los movimientos de pagos que no se anulan, según por qué; cada uno sale en una sola lista. */
export interface MovimientosQueNoSeAnulan {
  cobrados: string[];
  /** El pago que sustituyó a un cheque de apertura anulado, con la decisión vigente. */
  sustitutos: string[];
}

export async function movimientosDePagarQueNoSeAnulan(
  movimientoIds: readonly string[],
): Promise<MovimientosQueNoSeAnulan> {
  if (movimientoIds.length === 0) return { cobrados: [], sustitutos: [] };
  const { rows } = await transaccionEnCurso().execute<{ id: string; cobrado: boolean }>(
    sql`select pedido.id::text as id, ${esDeUnCobrado} as cobrado
          from unnest(${sql.param([...movimientoIds])}::uuid[]) as pedido(id)
         where ${esDeUnCobrado} or ${esPagoSustituto}`,
  );
  return {
    cobrados: rows.filter(({ cobrado }) => cobrado).map((fila) => fila.id),
    sustitutos: rows.filter(({ cobrado }) => !cobrado).map((fila) => fila.id),
  };
}

/** Los retiros cuyo cheque o nota es alguno de esos movimientos (el depósito del sobrante no: anularlo los reabre). */
export async function retirosDeLosMovimientos(movimientoIds: readonly string[]): Promise<RetiroDeUnMovimiento[]> {
  if (movimientoIds.length === 0) return [];
  const { rows } = await transaccionEnCurso().execute<FilaDeRetiro>(
    sql`select r.movimiento_id::text as "movimientoId", r.estado, r.numero, r.anio_de_numero as "anioDeNumero",
               m.conciliacion_id is not null as conciliado,
               array(select p.numero::text from cuentas_por_pagar.pagos p
                      where p.retiro_id = r.id and p.estado = 'vigente') as "pagosVigentes"
          from cuentas_por_pagar.retiros_de_efectivo r
          join bancos.movimientos m on m.id = r.movimiento_id
         where r.movimiento_id = any(${sql.param([...movimientoIds])}::uuid[])`,
  );
  return rows.map(({ movimientoId, conciliado, pagosVigentes, ...retiro }) => ({
    movimientoId,
    conciliado,
    pagosVigentes,
    retiro,
  }));
}

type FilaDeRetiro = Record<string, unknown> &
  Pick<RetiroDeUnMovimiento, 'movimientoId' | 'conciliado' | 'pagosVigentes'> &
  RetiroDeUnMovimiento['retiro'];
