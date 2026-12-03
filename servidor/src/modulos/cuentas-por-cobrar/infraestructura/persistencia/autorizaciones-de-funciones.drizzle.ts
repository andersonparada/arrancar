import { eq, sql } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AutorizacionDeFuncion,
  AutorizacionesDeFunciones,
} from '../../aplicacion/puertos/puertos-de-autorizacion.js';
import { autorizacionesDeCaja } from './autorizaciones-de-caja.tablas.js';
import { cajas } from './cajas.tablas.js';

/**
 * La autorización de apagar una función queda en `autorizaciones_de_caja`, atada a la caja directa de la empresa (§4.8
 * y §24.4). Como la segunda persona se identificó en la misma solicitud, nace ya usada: no queda nada que reutilizar.
 */
export class AutorizacionesDeFuncionesDrizzle implements AutorizacionesDeFunciones {
  async registrar(autorizacion: AutorizacionDeFuncion): Promise<string> {
    const transaccion = transaccionEnCurso();
    const [directa] = await transaccion.select({ id: cajas.id }).from(cajas).where(eq(cajas.clase, 'directa')).limit(1);
    if (!directa) throw new Error('La empresa no tiene su caja directa: falló preparar_empresa.');
    const [fila] = await transaccion
      .insert(autorizacionesDeCaja)
      .values({
        empresaId: contextoEnCurso().empresaId,
        cajaId: directa.id,
        accion: 'apagar_funcion',
        hashDeOperacion: autorizacion.huellaDeLaOperacion,
        solicitadaPor: autorizacion.solicitadaPor,
        autorizadaPor: autorizacion.autorizadaPor,
        autoaprobada: autorizacion.autoaprobada,
        expiraEn: sql`now() + interval '2 minutes'`,
        usadaEn: sql`now()`,
      })
      .returning({ id: autorizacionesDeCaja.id });
    return fila!.id;
  }
}
