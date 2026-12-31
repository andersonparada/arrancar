import { desc, eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CambiosDeNotaRechazada,
  NotaRechazadaGuardada,
  NotaRechazadaNueva,
  NotasRechazadas,
} from '../../aplicacion/puertos/puertos-de-notas-rechazadas.js';
import { notasRechazadasPorLaSat as t } from './notas-rechazadas.tablas.js';
import { notasDeVenta } from './notas-de-venta.tablas.js';
import { tramitesFel } from './tramites-fel.tablas.js';

export class NotasRechazadasDrizzle implements NotasRechazadas {
  async crear(nueva: NotaRechazadaNueva): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .insert(t)
      .values(nueva)
      .onConflictDoNothing({ target: [t.empresaId, t.solicitudId] })
      .returning({ id: t.id });
    return fila?.id ?? null;
  }

  async deLaNueva(solicitudId: string): Promise<NotaRechazadaGuardada | null> {
    const [fila] = await transaccionEnCurso().select().from(t).where(eq(t.nuevaSolicitudId, solicitudId)).for('update');
    return fila ?? null;
  }

  /** La nota y el trámite se leen con su seguridad por caja: sin la caja de la venta no sale nada. */
  deLaVenta(ventaId: string): Promise<NotaRechazadaGuardada[]> {
    return transaccionEnCurso()
      .select()
      .from(t)
      .where(
        sql`${t.origenId} in (select id from ${notasDeVenta} where ${notasDeVenta.ventaId} = ${ventaId}
          union all select id from ${tramitesFel} where ${tramitesFel.ventaId} = ${ventaId})`,
      )
      .orderBy(desc(t.creadoEn), desc(t.id));
  }

  async anotar(id: string, cambios: CambiosDeNotaRechazada): Promise<void> {
    await transaccionEnCurso().update(t).set(cambios).where(eq(t.id, id));
  }
}
