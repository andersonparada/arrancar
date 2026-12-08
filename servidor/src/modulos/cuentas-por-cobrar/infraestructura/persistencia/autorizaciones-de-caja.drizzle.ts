import { and, eq, gt, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AutorizacionConsumida,
  AutorizacionEmitida,
  AutorizacionesDeCaja,
  ConsumoDeAutorizacion,
  NuevaAutorizacionDeCaja,
} from '../../aplicacion/puertos/puertos-de-autorizaciones.js';
import { VIGENCIA_DE_AUTORIZACION_EN_SEGUNDOS } from '../../dominio/acciones-autorizables.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';

/** La tabla tiene seguridad por empresa y por alcance de la caja (RLS); no se borra ni se actualiza más que `usada_en`. */
export class AutorizacionesDeCajaDrizzle implements AutorizacionesDeCaja {
  async emitir(nueva: NuevaAutorizacionDeCaja): Promise<AutorizacionEmitida> {
    const [fila] = await transaccionEnCurso()
      .insert(autorizacionesDeCaja)
      .values({
        ...nueva,
        expiraEn: sql`now() + make_interval(secs => ${VIGENCIA_DE_AUTORIZACION_EN_SEGUNDOS})`,
      })
      .returning({ id: autorizacionesDeCaja.id, expiraEn: autorizacionesDeCaja.expiraEn });
    return fila!;
  }

  /** Un solo `update` condicionado a toda la operación: dos intentos a la vez no pueden gastarla los dos. */
  async consumir(consumo: ConsumoDeAutorizacion): Promise<AutorizacionConsumida | null> {
    const [fila] = await transaccionEnCurso()
      .update(autorizacionesDeCaja)
      .set({ usadaEn: sql`now()` })
      .where(
        and(
          eq(autorizacionesDeCaja.id, consumo.autorizacionId),
          eq(autorizacionesDeCaja.accion, consumo.accion),
          eq(autorizacionesDeCaja.cajaId, consumo.cajaId),
          eq(autorizacionesDeCaja.solicitadaPor, consumo.solicitadaPor),
          eq(autorizacionesDeCaja.hashDeOperacion, consumo.hashDeOperacion),
          sql`${autorizacionesDeCaja.monto} is not distinct from ${consumo.monto}::numeric`,
          isNull(autorizacionesDeCaja.usadaEn),
          gt(autorizacionesDeCaja.expiraEn, sql`now()`),
        ),
      )
      .returning({
        autorizadaPor: autorizacionesDeCaja.autorizadaPor,
        autoaprobada: autorizacionesDeCaja.autoaprobada,
      });
    return fila ?? null;
  }
}
