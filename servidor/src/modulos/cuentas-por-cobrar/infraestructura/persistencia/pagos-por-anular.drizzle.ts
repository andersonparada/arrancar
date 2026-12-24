import { and, asc, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoPorAnular } from '../../dominio/anulacion-de-venta.js';
import type { DevolucionRevisada } from '../../dominio/devolucion-de-venta-directa.js';
import { mediosDePago } from './catalogos-de-caja.tablas.js';
import { conChequeRechazado } from './pago-con-cheque-rechazado.sql.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';
import { turnos } from './turnos.tablas.js';

/** Un pago vigente cuyo cheque no se rechazó: lo que de verdad entró y todavía puede devolverse. */
const sinRechazo = sql`not ${conChequeRechazado('pagos_de_venta')}`;

/** Los pagos vigentes de una venta con su medio, el día y el estado del turno donde entraron, sin los rechazados. */
export async function leerPagosPorAnular(ventaId: string): Promise<PagoPorAnular[]> {
  const filas = await transaccionEnCurso()
    .select({
      id: pagosDeVenta.id,
      medioId: pagosDeVenta.medioId,
      medio: mediosDePago.nombre,
      esEfectivo: mediosDePago.esEfectivo,
      clave: mediosDePago.claveDeSistema,
      monto: pagosDeVenta.monto,
      dia: sql<string>`(${pagosDeVenta.creadoEn} at time zone 'America/Guatemala')::date::text`,
      estadoDelTurno: turnos.estado,
      referencia: pagosDeVenta.referencia,
      bancoDelCheque: pagosDeVenta.bancoDelCheque,
    })
    .from(pagosDeVenta)
    .innerJoin(mediosDePago, eq(mediosDePago.id, pagosDeVenta.medioId))
    .leftJoin(turnos, eq(turnos.id, pagosDeVenta.turnoId))
    .where(and(eq(pagosDeVenta.ventaId, ventaId), eq(pagosDeVenta.vigente, true), sinRechazo))
    .orderBy(asc(pagosDeVenta.id));
  return filas.map(({ monto, clave, ...fila }) => ({
    ...fila,
    esCheque: clave === 'cheque',
    montoCentavos: aCentavos(monto),
  }));
}

const deTurnoNoCerrado = sql`not exists (select 1 from ${turnos} t
  where t.id = pagos_de_venta.turno_id and t.estado = 'cerrado')`;

/**
 * Deja sin vigencia los pagos de una venta anulada, salvo los de un turno cerrado: su cierre no se toca y el dinero sale
 * por una devolución de hoy. El de un cheque rechazado tampoco cambia: nunca entró. En la venta directa cada pago anota
 * con qué se regresó, la referencia y quién recibió.
 */
export async function anularPagos(ventaId: string, devolucion: DevolucionRevisada | null): Promise<void> {
  const delaVenta = and(eq(pagosDeVenta.ventaId, ventaId), sinRechazo, deTurnoNoCerrado);
  if (!devolucion) {
    await transaccionEnCurso().update(pagosDeVenta).set({ vigente: false }).where(delaVenta);
    return;
  }
  const { recibio } = devolucion;
  for (const { pagoId, devueltoCon, referencia } of devolucion.partes) {
    await transaccionEnCurso()
      .update(pagosDeVenta)
      .set({ vigente: false, devueltoCon, referenciaDeDevolucion: referencia, recibioLaDevolucion: recibio })
      .where(and(delaVenta, eq(pagosDeVenta.id, pagoId)));
  }
}
