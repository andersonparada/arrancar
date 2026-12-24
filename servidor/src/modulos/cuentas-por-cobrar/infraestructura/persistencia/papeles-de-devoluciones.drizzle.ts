import { eq, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PapelesDeDevoluciones } from '../../aplicacion/puertos/puertos-de-devoluciones.js';
import { devoluciones } from './devoluciones.tablas.js';
import { nombreDe } from './directos-del-rango.consulta.js';

/** La constancia y la hoja firmada de una devolución (RLS por empresa). */
export class PapelesDeDevolucionesDrizzle implements PapelesDeDevoluciones {
  async autorizadoPor(autorizacionId: string): Promise<string | null> {
    const autorizadora = sql`cuentas_por_cobrar.autorizadora_de_operacion(${autorizacionId}::uuid)`;
    const { rows } = await transaccionEnCurso().execute<{ nombre: string | null }>(
      sql`select ${nombreDe(autorizadora)} as nombre`,
    );
    return rows[0]?.nombre ?? null;
  }

  async emitirConstancia(devolucionId: string): Promise<boolean> {
    const tx = transaccionEnCurso();
    const esta = eq(devoluciones.id, devolucionId);
    const [fila] = await tx
      .select({ emitida: devoluciones.constanciaEmitidaEn })
      .from(devoluciones)
      .where(esta)
      .for('update');
    if (fila?.emitida) return true;
    await tx.update(devoluciones).set({ constanciaEmitidaEn: new Date() }).where(esta);
    return false;
  }

  async marcarHoja(devolucionId: string, archivadaPor: string | null): Promise<void> {
    await transaccionEnCurso()
      .update(devoluciones)
      .set({ hojaArchivadaPor: archivadaPor, hojaArchivadaEn: archivadaPor ? new Date() : null })
      .where(eq(devoluciones.id, devolucionId));
  }
}
