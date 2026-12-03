import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AutorizacionesDeOperacion, AutorizacionPorConsumir } from '../../aplicacion/puertos/puertos-de-cobros.js';
import { autorizacionesDeCaja, type AccionAutorizable } from './autorizaciones-de-caja.tablas.js';
import { cajas } from './cajas.tablas.js';

/**
 * Consume la autorización de una segunda persona (§4.8) con una sola sentencia: `update … where usada_en is null and
 * expira_en > now()`. Debe ser de esta acción y de esta operación (su hash), de quien la pide y de la caja directa, que
 * es donde viven las operaciones sin caja. Quien la emite (VCJ-3b) calcula el mismo hash.
 */
export class AutorizacionesDeOperacionDrizzle implements AutorizacionesDeOperacion {
  async consumir({ usuarioId }: Operador, { autorizacionId, accion, hash }: AutorizacionPorConsumir): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .update(autorizacionesDeCaja)
      .set({ usadaEn: new Date() })
      .where(
        and(
          eq(autorizacionesDeCaja.id, autorizacionId),
          eq(autorizacionesDeCaja.accion, accion as AccionAutorizable),
          eq(autorizacionesDeCaja.hashDeOperacion, hash),
          eq(autorizacionesDeCaja.solicitadaPor, usuarioId),
          isNull(autorizacionesDeCaja.usadaEn),
          gt(autorizacionesDeCaja.expiraEn, sql`now()`),
          sql`${autorizacionesDeCaja.cajaId} in (select c.id from ${cajas} c where c.clase = 'directa')`,
        ),
      )
      .returning({ id: autorizacionesDeCaja.id });
    return filas.length > 0;
  }
}
