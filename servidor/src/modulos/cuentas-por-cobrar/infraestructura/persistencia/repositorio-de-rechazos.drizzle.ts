import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RechazoPorGuardar, RepositorioDeRechazos } from '../../aplicacion/puertos/puertos-de-rechazos.js';
import type { Cobro } from '../../dominio/cobros/cobro.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeFila } from './cobro.mapeador.js';
import { cobros } from './cobros.tablas.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';
import { pagosDeVenta } from './pagos-de-venta.tablas.js';

/** Lo que escribe el rechazo de un cheque. La tabla tiene RLS por empresa: ninguna consulta filtra por empresa. */
export class RepositorioDeRechazosDrizzle implements RepositorioDeRechazos {
  async bloquearElPago(cobroId: string): Promise<Cobro[]> {
    const [pedido] = await transaccionEnCurso()
      .select({ grupo: cobros.grupoDePagoId })
      .from(cobros)
      .where(eq(cobros.id, cobroId));
    if (!pedido) return [];
    const filas = await transaccionEnCurso()
      .select()
      .from(cobros)
      .where(or(eq(cobros.id, cobroId), pedido.grupo ? eq(cobros.grupoDePagoId, pedido.grupo) : undefined))
      .orderBy(asc(cobros.id))
      .for('update');
    return filas.map(cobroDeFila);
  }

  async tienenDevoluciones(cobroIds: readonly string[]): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: devolucionesDeSaldo.id })
      .from(devolucionesDeSaldo)
      .innerJoin(devoluciones, eq(devoluciones.id, devolucionesDeSaldo.devolucionId))
      .where(and(inArray(devolucionesDeSaldo.cobroId, [...cobroIds]), eq(devoluciones.estado, 'vigente')))
      .limit(1);
    return filas.length > 0;
  }

  async cargosPagados(cobroIds: readonly string[]): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ cargoId: aplicacionesDeCobros.cargoId })
      .from(aplicacionesDeCobros)
      .where(and(inArray(aplicacionesDeCobros.cobroId, [...cobroIds]), eq(aplicacionesDeCobros.vigente, true)));
    return filas.map(({ cargoId }) => cargoId);
  }

  async rechazar(operador: Operador, { cobroIds, fecha, motivo, movimientoDeRechazoId }: RechazoPorGuardar) {
    const ahora = new Date();
    await transaccionEnCurso()
      .update(cobros)
      .set({
        estado: 'rechazado',
        rechazadoEn: ahora,
        rechazadoPor: operador.usuarioId,
        motivoDeRechazo: motivo,
        fechaDeRechazo: fecha,
        movimientoDeRechazoId,
      })
      .where(inArray(cobros.id, [...cobroIds]));
    await transaccionEnCurso()
      .update(aplicacionesDeCobros)
      .set({ vigente: false, actualizadoEn: ahora })
      .where(and(inArray(aplicacionesDeCobros.cobroId, [...cobroIds]), eq(aplicacionesDeCobros.vigente, true)));
  }

  async responsableDelTurnoConElCheque(cobroIds: readonly string[]): Promise<string | null> {
    const ids = sql`array[${sql.join(
      cobroIds.map((id) => sql`${id}::uuid`),
      sql`, `,
    )}]`;
    const { rows } = await transaccionEnCurso().execute<{ responsable: string }>(
      sql`select responsable from cuentas_por_cobrar.turno_con_el_cheque(${ids})`,
    );
    return rows[0]?.responsable ?? null;
  }

  async ventaDe(cobroId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ ventaId: pagosDeVenta.ventaId })
      .from(cobros)
      .innerJoin(pagosDeVenta, eq(pagosDeVenta.id, cobros.pagoDeVentaId))
      .where(eq(cobros.id, cobroId));
    return fila?.ventaId ?? null;
  }
}
