import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RechazoPorGuardar, RepositorioDeRechazos } from '../../aplicacion/puertos/puertos-de-rechazos.js';
import type { LineaDevuelta } from '../../dominio/cobros/cargo-por-devolucion.js';
import type { Cobro } from '../../dominio/cobros/cobro.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { cobroDeFila } from './cobro.mapeador.js';
import { cobros } from './cobros.tablas.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';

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

  async lineasDevueltas(cobroIds: readonly string[]): Promise<LineaDevuelta[]> {
    const filas = await transaccionEnCurso()
      .select({
        lineaId: devolucionesDeSaldo.id,
        devolucionId: devoluciones.id,
        cobroId: devolucionesDeSaldo.cobroId,
        numero: sql<string>`concat_ws('/', ${devoluciones.numero}, nullif(${devoluciones.anioDeNumero}, 0))`,
        fecha: devoluciones.fecha,
        medio: devoluciones.medio,
        monto: devolucionesDeSaldo.monto,
      })
      .from(devolucionesDeSaldo)
      .innerJoin(devoluciones, eq(devoluciones.id, devolucionesDeSaldo.devolucionId))
      .where(and(inArray(devolucionesDeSaldo.cobroId, [...cobroIds]), eq(devoluciones.estado, 'vigente')))
      .orderBy(asc(devoluciones.fecha), asc(devoluciones.anioDeNumero), asc(devoluciones.numero));
    return filas.map(({ cobroId, monto, ...fila }) => ({
      ...fila,
      cobroId: cobroId!,
      montoCentavos: aCentavos(monto),
    }));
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
}
