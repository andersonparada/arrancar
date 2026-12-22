import { and, eq } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { Devolucion, DevolucionNueva, OrigenDeDevolucion } from '../../dominio/devolucion.js';
import type { RepositorioDeDevoluciones } from '../../aplicacion/puertos/puertos-de-devoluciones.js';
import type { AnulacionConMotivo } from '../../aplicacion/puertos/puertos-de-saldo-a-favor.js';
import { devoluciones, devolucionesDeSaldo } from './devoluciones.tablas.js';

export type FilaDeDevolucion = typeof devoluciones.$inferSelect;

export const devolucionDeFila = (fila: FilaDeDevolucion, origenes: OrigenDeDevolucion[]): Devolucion => ({
  id: fila.id,
  clienteId: fila.clienteId,
  numero: fila.numero,
  anioDeNumero: fila.anioDeNumero,
  fecha: fila.fecha,
  montoCentavos: aCentavos(fila.monto),
  movimientoId: fila.movimientoId,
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
    const { empresaId } = contextoEnCurso();
    const tx = transaccionEnCurso();
    await tx.insert(devoluciones).values({ ...nueva, empresaId, monto: deCentavos(montoCentavos) });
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

  async tieneVigentesDelCobro(cobroId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: devolucionesDeSaldo.id })
      .from(devolucionesDeSaldo)
      .where(and(eq(devolucionesDeSaldo.cobroId, cobroId), eq(devolucionesDeSaldo.vigente, true)))
      .limit(1);
    return filas.length > 0;
  }
}
