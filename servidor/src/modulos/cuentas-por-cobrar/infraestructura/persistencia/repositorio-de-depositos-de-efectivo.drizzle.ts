import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionDelDeposito,
  RepositorioDeDepositosDeEfectivo,
} from '../../aplicacion/puertos/puertos-de-depositos.js';
import type { DepositoDeEfectivo, ReciboPorDepositar } from '../../dominio/cobros/deposito-de-efectivo.js';
import { cobros } from './cobros.tablas.js';
import { depositosDeEfectivo } from './depositos-de-efectivo.tablas.js';
import { devueltoEnEfectivoDe, porDepositar } from './efectivo-por-depositar.sql.js';
import { depositosDeEfectivoRecibos } from './depositos-de-efectivo-recibos.tablas.js';

/** El depósito en el dominio (el dinero en centavos enteros); `cobroIds` se lee aparte. */
export function depositoDeFila(fila: typeof depositosDeEfectivo.$inferSelect, cobroIds: string[]): DepositoDeEfectivo {
  return {
    id: fila.id,
    cuentaBancariaId: fila.cuentaBancariaId,
    movimientoId: fila.movimientoId,
    fecha: fila.fecha,
    totalDeRecibosCentavos: aCentavos(fila.totalDeRecibos),
    montoDepositadoCentavos: aCentavos(fila.montoDepositado),
    diferenciaCentavos: aCentavos(fila.diferencia),
    motivoDeDiferencia: fila.motivoDeDiferencia,
    referencia: fila.referencia,
    montoSinReciboCentavos: aCentavos(fila.montoSinRecibo),
    habiaSinReciboCentavos: fila.habiaSinRecibo === null ? null : aCentavos(fila.habiaSinRecibo),
    excesoCentavos: aCentavos(fila.excesoSobreLoGuardado),
    sobreElTopeCentavos: aCentavos(fila.sobreElTopeDeHoy),
    motivoDeExceso: fila.motivoDeExceso,
    reemplazaAId: fila.reemplazaAId,
    motivoDeCorreccion: fila.motivoDeCorreccion,
    autorizacionId: fila.autorizacionId,
    estado: fila.estado,
    cobroIds,
  };
}

/** Lo que agregó CXC-DG-A, en las columnas de la tabla. */
function columnasDelDineroSinRecibo(deposito: Omit<DepositoDeEfectivo, 'cobroIds' | 'estado'>) {
  const habia = deposito.habiaSinReciboCentavos;
  return {
    montoSinRecibo: deCentavos(deposito.montoSinReciboCentavos),
    habiaSinRecibo: habia === null ? null : deCentavos(habia),
    excesoSobreLoGuardado: deCentavos(deposito.excesoCentavos),
    sobreElTopeDeHoy: deCentavos(deposito.sobreElTopeCentavos),
    motivoDeExceso: deposito.motivoDeExceso,
    reemplazaAId: deposito.reemplazaAId ?? null,
    motivoDeCorreccion: deposito.motivoDeCorreccion ?? null,
    autorizacionId: deposito.autorizacionId ?? null,
  };
}

/**
 * Escribe los depósitos de efectivo y su liga con los recibos. Los recibos se bloquean (`for update`, en orden de id) y
 * la liga solo toca los que siguen pendientes: así dos depósitos a la vez no se llevan el mismo recibo. La tabla tiene
 * seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa.
 */
export class RepositorioDeDepositosDeEfectivoDrizzle implements RepositorioDeDepositosDeEfectivo {
  async bloquearRecibos(cobroIds: readonly string[]): Promise<ReciboPorDepositar[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(cobros)
      .where(inArray(cobros.id, [...cobroIds]))
      .orderBy(asc(cobros.id))
      .for('update');
    // Con los recibos ya bloqueados: lo devuelto en efectivo ya salió de la mano y no se deposita.
    const devueltos = await devueltoEnEfectivoDe(cobroIds);
    return filas.map((fila) => ({
      id: fila.id,
      numeroImpreso: fila.numeroImpreso,
      forma: fila.forma,
      medio: fila.medio,
      estado: fila.estado,
      fecha: fila.fecha,
      montoCentavos: aCentavos(fila.monto) - (devueltos.get(fila.id) ?? 0),
      moneda: fila.moneda,
      depositoDeEfectivoId: fila.depositoDeEfectivoId,
    }));
  }

  async agregar(deposito: Omit<DepositoDeEfectivo, 'cobroIds' | 'estado'>): Promise<void> {
    const { empresaId } = contextoEnCurso();
    await transaccionEnCurso()
      .insert(depositosDeEfectivo)
      .values({
        id: deposito.id,
        empresaId,
        cuentaBancariaId: deposito.cuentaBancariaId,
        movimientoId: deposito.movimientoId,
        fecha: deposito.fecha,
        totalDeRecibos: deCentavos(deposito.totalDeRecibosCentavos),
        montoDepositado: deCentavos(deposito.montoDepositadoCentavos),
        diferencia: deCentavos(deposito.diferenciaCentavos),
        motivoDeDiferencia: deposito.motivoDeDiferencia,
        referencia: deposito.referencia,
        ...columnasDelDineroSinRecibo(deposito),
        // La hora de ahora y no la del inicio de la transacción (ver `saleDeSuRecibo`).
        creadoEn: sql`clock_timestamp()`,
      });
  }

  async ligarRecibos(depositoId: string, cobroIds: readonly string[]): Promise<number> {
    const tx = transaccionEnCurso();
    const { empresaId } = contextoEnCurso();
    const ligados = await tx
      .update(cobros)
      .set({ depositoDeEfectivoId: depositoId })
      .where(and(inArray(cobros.id, [...cobroIds]), isNull(cobros.depositoDeEfectivoId), eq(cobros.estado, 'vigente')))
      .returning({ id: cobros.id, monto: porDepositar });
    if (ligados.length === 0) return 0;
    await tx
      .insert(depositosDeEfectivoRecibos)
      .values(ligados.map(({ id, monto }) => ({ empresaId, depositoId, cobroId: id, monto })));
    return ligados.length;
  }

  async bloquear(id: string): Promise<DepositoDeEfectivo | null> {
    const tx = transaccionEnCurso();
    const [fila] = await tx.select().from(depositosDeEfectivo).where(eq(depositosDeEfectivo.id, id)).for('update');
    if (!fila) return null;
    const ligados = await tx
      .select({ cobroId: depositosDeEfectivoRecibos.cobroId })
      .from(depositosDeEfectivoRecibos)
      .where(eq(depositosDeEfectivoRecibos.depositoId, id))
      .orderBy(asc(depositosDeEfectivoRecibos.cobroId));
    return depositoDeFila(
      fila,
      ligados.map(({ cobroId }) => cobroId),
    );
  }

  async anotadoEn(id: string): Promise<Date> {
    const { rows } = await transaccionEnCurso().execute<{ anotado_en: string }>(sql`
      with recursive cadena as (
        select reemplaza_a_id, creado_en from cuentas_por_cobrar.depositos_de_efectivo where id = ${id}
        union all
        select d.reemplaza_a_id, d.creado_en
        from cuentas_por_cobrar.depositos_de_efectivo d join cadena c on d.id = c.reemplaza_a_id
      )
      select min(creado_en) as anotado_en from cadena`);
    return new Date(rows[0]!.anotado_en);
  }

  /** Los recibos quedan pendientes (`cobros.deposito_de_efectivo_id` nulo); la liga histórica del depósito se conserva. */
  async soltarRecibos(depositoId: string): Promise<void> {
    await transaccionEnCurso()
      .update(cobros)
      .set({ depositoDeEfectivoId: null })
      .where(eq(cobros.depositoDeEfectivoId, depositoId));
  }

  async marcarAnulado(depositoId: string, { fecha, fechaDeReversa, motivo }: AnulacionDelDeposito): Promise<void> {
    const { usuarioId } = contextoEnCurso();
    await transaccionEnCurso()
      .update(depositosDeEfectivo)
      .set({
        estado: 'anulado',
        fechaDeAnulacion: fecha,
        fechaDeReversa,
        anuladoEn: sql`clock_timestamp()`,
        anuladoPor: usuarioId,
        motivoDeAnulacion: motivo,
      })
      .where(eq(depositosDeEfectivo.id, depositoId));
  }

  delMovimiento(movimientoId: string): Promise<Array<{ id: string; estado: DepositoDeEfectivo['estado'] }>> {
    return transaccionEnCurso()
      .select({ id: depositosDeEfectivo.id, estado: depositosDeEfectivo.estado })
      .from(depositosDeEfectivo)
      .where(eq(depositosDeEfectivo.movimientoId, movimientoId));
  }
}
