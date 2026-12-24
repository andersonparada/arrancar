import { asc, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PagoDelAbono, RepositorioDeAbonos } from '../../aplicacion/puertos/puertos-de-abonos.js';
import type { AbonoRegistrado } from '../../dominio/abonos/abono.js';
import { abonosYReintegros } from './abonos-y-reintegros.tablas.js';

type Fila = typeof abonosYReintegros.$inferSelect;

const aAbono = (fila: Fila): AbonoRegistrado => ({
  id: fila.id,
  descuentoId: fila.descuentoId,
  tipo: fila.tipo,
  forma: fila.forma,
  fecha: fila.fecha,
  montoCentavos: aCentavos(fila.monto),
  motivo: fila.motivo,
  recibidoPor: fila.recibidoPor,
  movimientoId: fila.movimientoId,
  novedadId: fila.novedadId,
  autorizacionId: fila.autorizacionId,
  terminoElDescuento: fila.terminoElDescuento,
  estado: fila.estado,
  fechaDeAnulacion: fila.fechaDeAnulacion,
  motivoDeAnulacion: fila.motivoDeAnulacion,
  registradoPor: fila.creadoPor,
  pagadoPor: fila.pagadoPor,
  fechaDePago: fila.fechaDePago,
});

/** La tabla tiene seguridad por empresa, localidad y grupo (RLS): ninguna consulta filtra por ellas. */
export class RepositorioDeAbonosDrizzle implements RepositorioDeAbonos {
  async agregar(
    abono: AbonoRegistrado,
    ubicacion: { empresaId: string; localidadId: string; grupoDePagoId: string },
  ): Promise<void> {
    await transaccionEnCurso()
      .insert(abonosYReintegros)
      .values({
        id: abono.id,
        descuentoId: abono.descuentoId,
        ...ubicacion,
        tipo: abono.tipo,
        forma: abono.forma,
        fecha: abono.fecha,
        monto: deCentavos(abono.montoCentavos),
        motivo: abono.motivo,
        recibidoPor: abono.recibidoPor,
        movimientoId: abono.movimientoId,
        novedadId: abono.novedadId,
        autorizacionId: abono.autorizacionId ?? null,
        terminoElDescuento: abono.terminoElDescuento,
        estado: abono.estado,
        pagadoPor: abono.pagadoPor ?? null,
        fechaDePago: abono.fechaDePago ?? null,
      });
  }

  async bloquear(abonoId: string): Promise<AbonoRegistrado | null> {
    const [fila] = await transaccionEnCurso()
      .select()
      .from(abonosYReintegros)
      .where(eq(abonosYReintegros.id, abonoId))
      .for('update');
    return fila ? aAbono(fila) : null;
  }

  async anular(abonoId: string, anulacion: { fecha: string; motivo: string }): Promise<void> {
    await transaccionEnCurso()
      .update(abonosYReintegros)
      .set({ estado: 'anulado', fechaDeAnulacion: anulacion.fecha, motivoDeAnulacion: anulacion.motivo })
      .where(eq(abonosYReintegros.id, abonoId));
  }

  async pagar(abonoId: string, pago: PagoDelAbono): Promise<void> {
    await transaccionEnCurso()
      .update(abonosYReintegros)
      .set({ estado: 'vigente', ...pago })
      .where(eq(abonosYReintegros.id, abonoId));
  }

  async respaldaAlguno(movimientoId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ respalda: boolean }>(
      sql`select planilla.respalda_abono_o_reintegro(${movimientoId}::uuid) as respalda`,
    );
    return rows[0]?.respalda === true;
  }

  async listarDe(descuentoId: string): Promise<AbonoRegistrado[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(abonosYReintegros)
      .where(eq(abonosYReintegros.descuentoId, descuentoId))
      .orderBy(asc(abonosYReintegros.fecha), asc(abonosYReintegros.creadoEn));
    return filas.map(aAbono);
  }
}
