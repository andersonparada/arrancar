import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AceptacionDeTurno, AutorizacionesDeTurno } from '../../aplicacion/puertos/puertos-de-turnos.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';

/** Gasta la aceptación con un solo `update` condicionado: dos intentos a la vez no pueden usarla los dos. */
export class AutorizacionesDeTurnoDrizzle implements AutorizacionesDeTurno {
  async consumirAceptacion(aceptacion: AceptacionDeTurno): Promise<boolean> {
    const consumidas = await transaccionEnCurso()
      .update(autorizacionesDeCaja)
      .set({ usadaEn: sql`now()` })
      .where(
        and(
          eq(autorizacionesDeCaja.id, aceptacion.autorizacionId),
          eq(autorizacionesDeCaja.accion, 'aceptar_turno'),
          eq(autorizacionesDeCaja.cajaId, aceptacion.cajaId),
          eq(autorizacionesDeCaja.autorizadaPor, aceptacion.autorizadaPor),
          eq(autorizacionesDeCaja.solicitadaPor, aceptacion.solicitadaPor),
          eq(autorizacionesDeCaja.hashDeOperacion, aceptacion.hashDeOperacion),
          isNull(autorizacionesDeCaja.usadaEn),
          gt(autorizacionesDeCaja.expiraEn, sql`now()`),
        ),
      )
      .returning({ id: autorizacionesDeCaja.id });
    return consumidas.length === 1;
  }
}
