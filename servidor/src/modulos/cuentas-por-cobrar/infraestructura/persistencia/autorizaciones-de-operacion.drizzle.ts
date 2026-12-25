import { and, eq, gt, isNull, notInArray, sql } from 'drizzle-orm';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AutorizacionConsumida } from '../../aplicacion/puertos/puertos-de-autorizaciones.js';
import type { AutorizacionesDeOperacion, AutorizacionPorConsumir } from '../../aplicacion/puertos/puertos-de-cobros.js';
import type {
  AutorizacionDeOtraPersona,
  AutorizacionesDeDevolucion,
} from '../../aplicacion/puertos/puertos-de-devoluciones.js';
import { autorizacionesDeCaja, type AccionAutorizable } from './autorizaciones-de-caja.tablas.js';
import { cajas } from './cajas.tablas.js';

/**
 * Consume la autorización de una segunda persona (§4.8) con una sola sentencia: `update … where usada_en is null and
 * expira_en > now()`. Debe ser de esta acción y de esta operación (su hash), de quien la pide y de la caja directa, que
 * es donde viven las operaciones sin caja. Quien la emite (VCJ-3b) calcula el mismo hash.
 */
export class AutorizacionesDeOperacionDrizzle implements AutorizacionesDeOperacion, AutorizacionesDeDevolucion {
  async consumir(
    { usuarioId }: Operador,
    { autorizacionId, accion, hash }: AutorizacionPorConsumir,
  ): Promise<AutorizacionConsumida | null> {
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
      .returning({
        autorizadaPor: autorizacionesDeCaja.autorizadaPor,
        autoaprobada: autorizacionesDeCaja.autoaprobada,
      });
    return filas[0] ?? null;
  }

  async consumirPropia(
    { usuarioId }: Operador,
    { autorizacionId, hash }: { autorizacionId: string; hash: string },
  ): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .update(autorizacionesDeCaja)
      .set({ usadaEn: new Date() })
      .where(
        and(
          eq(autorizacionesDeCaja.id, autorizacionId),
          eq(autorizacionesDeCaja.accion, 'devolver_saldo_directo'),
          eq(autorizacionesDeCaja.hashDeOperacion, hash),
          eq(autorizacionesDeCaja.solicitadaPor, usuarioId),
          eq(autorizacionesDeCaja.autorizadaPor, usuarioId),
          eq(autorizacionesDeCaja.autoaprobada, true),
          isNull(autorizacionesDeCaja.usadaEn),
          gt(autorizacionesDeCaja.expiraEn, sql`now()`),
          sql`${autorizacionesDeCaja.cajaId} in (select c.id from ${cajas} c where c.clase = 'directa')`,
        ),
      )
      .returning({ id: autorizacionesDeCaja.id });
    return filas.length > 0;
  }

  /** Como `consumir`, pero además la autorizó una persona distinta de quien la pide y de las de `distintaDe`. */
  async consumirDeOtraPersona(
    { usuarioId }: Operador,
    { autorizacionId, accion, hash, distintaDe }: AutorizacionDeOtraPersona,
  ): Promise<boolean> {
    const vetados = [...new Set([usuarioId, ...distintaDe])];
    const filas = await transaccionEnCurso()
      .update(autorizacionesDeCaja)
      .set({ usadaEn: new Date() })
      .where(
        and(
          eq(autorizacionesDeCaja.id, autorizacionId),
          eq(autorizacionesDeCaja.accion, accion),
          eq(autorizacionesDeCaja.hashDeOperacion, hash),
          eq(autorizacionesDeCaja.solicitadaPor, usuarioId),
          eq(autorizacionesDeCaja.autoaprobada, false),
          notInArray(autorizacionesDeCaja.autorizadaPor, vetados),
          isNull(autorizacionesDeCaja.usadaEn),
          gt(autorizacionesDeCaja.expiraEn, sql`now()`),
          sql`${autorizacionesDeCaja.cajaId} in (select c.id from ${cajas} c where c.clase = 'directa')`,
        ),
      )
      .returning({ id: autorizacionesDeCaja.id });
    return filas.length > 0;
  }
}
