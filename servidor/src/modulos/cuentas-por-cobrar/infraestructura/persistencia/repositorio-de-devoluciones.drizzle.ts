import { saleDeSuRecibo } from './efectivo-por-depositar.sql.js';
import { and, eq, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Devolucion, DevolucionNueva, OrigenDeDevolucion } from '../../dominio/devolucion.js';
import type { RepositorioDeDevoluciones } from '../../aplicacion/puertos/puertos-de-devoluciones.js';
import type { AnulacionConMotivo } from '../../aplicacion/puertos/puertos-de-saldo-a-favor.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';

export type FilaDeDevolucion = typeof devoluciones.$inferSelect;

export const devolucionDeFila = (fila: FilaDeDevolucion, origenes: OrigenDeDevolucion[]): Devolucion => ({
  id: fila.id,
  clienteId: fila.clienteId,
  numero: fila.numero,
  anioDeNumero: fila.anioDeNumero,
  fecha: fila.fecha,
  montoCentavos: aCentavos(fila.monto),
  medio: fila.medio,
  referencia: fila.referencia,
  recibidoPor: fila.recibidoPor,
  autorizacionId: fila.autorizacionId,
  nombreDelCliente: fila.nombreDelCliente,
  registradaPorNombre: fila.registradaPorNombre,
  entregadoPor: fila.entregadoPor,
  laHizoElDueno: fila.laHizoElDueno,
  hojaArchivadaEn: fila.hojaArchivadaEn,
  movimientoId: fila.movimientoId,
  devolucionDeVentaId: fila.devolucionDeVentaId,
  motivo: fila.motivo,
  estado: fila.estado,
  origenes,
});

async function origenesDe(devolucionId: string): Promise<OrigenDeDevolucion[]> {
  const filas = await transaccionEnCurso()
    .select()
    .from(devolucionesDeSaldo)
    .where(eq(devolucionesDeSaldo.devolucionId, devolucionId));
  return filas.map(({ cobroId, abonoId, monto }) => ({ cobroId, abonoId, montoCentavos: aCentavos(monto) }));
}

/** Las devoluciones y de qué saldo sale cada parte; la seguridad por empresa (RLS) limita las filas. */
export class RepositorioDeDevolucionesDrizzle implements RepositorioDeDevoluciones {
  async agregar({ montoCentavos, origenes, ...nueva }: DevolucionNueva): Promise<void> {
    const { empresaId, usuarioId } = contextoEnCurso();
    const tx = transaccionEnCurso();
    // La hora de ahora y no la del inicio de la transacción: se compara con la de los depósitos para saber cuál fue antes.
    const creadoEn = sql`clock_timestamp()`;
    const registradaPorNombre = sql`(select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u
      where u.id = ${usuarioId}::uuid)`;
    const propios = { empresaId, monto: deCentavos(montoCentavos), creadoEn, registradaPorNombre };
    await tx.insert(devoluciones).values({ ...nueva, ...propios });
    await tx.insert(devolucionesDeSaldo).values(
      origenes.map(({ cobroId, abonoId, montoCentavos: centavos }) => ({
        empresaId,
        devolucionId: nueva.id,
        clienteId: nueva.clienteId,
        cobroId,
        abonoId,
        monto: deCentavos(centavos),
      })),
    );
  }

  async bloquear(id: string): Promise<Devolucion | null> {
    const [fila] = await transaccionEnCurso().select().from(devoluciones).where(eq(devoluciones.id, id)).for('update');
    return fila ? devolucionDeFila(fila, await origenesDe(id)) : null;
  }

  async anular(id: string, { anuladoPor, motivo }: AnulacionConMotivo): Promise<void> {
    const tx = transaccionEnCurso();
    await tx
      .update(devoluciones)
      .set({ estado: 'anulado', anuladoEn: new Date(), anuladoPor, motivoDeAnulacion: motivo })
      .where(eq(devoluciones.id, id));
    await tx
      .update(devolucionesDeSaldo)
      .set({ vigente: false, actualizadoEn: new Date() })
      .where(eq(devolucionesDeSaldo.devolucionId, id));
  }

  delMovimiento(movimientoId: string): Promise<Array<{ estado: Devolucion['estado'] }>> {
    return transaccionEnCurso()
      .select({ estado: devoluciones.estado })
      .from(devoluciones)
      .where(eq(devoluciones.movimientoId, movimientoId));
  }

  async tieneReciboDepositadoDespues(id: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute(sql`
      select 1 from cuentas_por_cobrar.devoluciones_de_saldo v
      join cuentas_por_cobrar.devoluciones d on d.id = v.devolucion_id
      join cuentas_por_cobrar.cobros on cuentas_por_cobrar.cobros.id = v.cobro_id
      join cuentas_por_cobrar.depositos_de_efectivo_recibos l on l.cobro_id = v.cobro_id
      join cuentas_por_cobrar.depositos_de_efectivo y on y.id = l.deposito_id
      where d.id = ${id} and ${saleDeSuRecibo} and y.estado = 'vigente' and y.creado_en > d.creado_en
      limit 1`);
    return rows.length > 0;
  }

  async cargosNacidos(id: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ id: documentosDeCartera.id })
      .from(documentosDeCartera)
      .innerJoin(devolucionesDeSaldo, eq(devolucionesDeSaldo.id, documentosDeCartera.devolucionDeSaldoId))
      .where(and(eq(devolucionesDeSaldo.devolucionId, id), eq(documentosDeCartera.estado, 'vigente')));
    return filas.map((fila) => fila.id);
  }

  async tieneVigentesDelCobro(cobroId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: devolucionesDeSaldo.id })
      .from(devolucionesDeSaldo)
      .where(and(eq(devolucionesDeSaldo.cobroId, cobroId), eq(devolucionesDeSaldo.vigente, true)))
      .limit(1);
    return filas.length > 0;
  }
}
