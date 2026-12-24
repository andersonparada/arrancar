import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { roles } from '../../../autorizacion/infraestructura/persistencia/roles.tablas.js';
import { usuarioRoles } from '../../../autorizacion/infraestructura/persistencia/permisos-de-usuario.tablas.js';
import { duenosDeEmpresas } from '../../../autorizacion/infraestructura/persistencia/duenos.tablas.js';
import type { EstadoDelAlta } from '../../../compartido/aplicacion/alta-de-la-cuenta.js';
import { transaccionEnCurso } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { cuentas } from './cuentas.tablas.js';
import { empresas } from './empresas.tablas.js';

/** Las cuentas en las que el usuario tiene un rol con acceso total: de ellas es propietario. */
const cuentasConAccesoTotal = (usuarioId: string) =>
  transaccionEnCurso()
    .select({ cuentaId: usuarioRoles.cuentaId })
    .from(usuarioRoles)
    .innerJoin(roles, eq(roles.id, usuarioRoles.rolId))
    .where(and(eq(usuarioRoles.usuarioId, usuarioId), eq(roles.accesoTotal, true)));

export class AltaDeLaCuentaDrizzle implements EstadoDelAlta {
  async estaTerminada(cuentaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ terminada: cuentas.altaTerminadaEn })
      .from(cuentas)
      .where(eq(cuentas.id, cuentaId));
    return !!fila?.terminada;
  }

  /** @returns si con este cambio de contraseña terminó el alta de alguna cuenta suya. */
  async terminarLasDelPropietario(usuarioId: string): Promise<boolean> {
    const terminadas = await transaccionEnCurso()
      .update(cuentas)
      .set({ altaTerminadaEn: sql`now()` })
      .where(and(isNull(cuentas.altaTerminadaEn), inArray(cuentas.id, cuentasConAccesoTotal(usuarioId))))
      .returning({ id: cuentas.id });
    return terminadas.length > 0;
  }

  /**
   * Propietario: tiene acceso total en la cuenta, o es dueño vigente de una de sus empresas, nombrado antes de que
   * terminara el alta (a uno nombrado después, soporte no lo puede tomar como puerta para suplantar a nadie).
   */
  async esPropietario(usuarioId: string, cuentaId: string): Promise<boolean> {
    const conAcceso = await cuentasConAccesoTotal(usuarioId);
    return conAcceso.some((fila) => fila.cuentaId === cuentaId) || this.esDuenoDelAlta(usuarioId, cuentaId);
  }

  private async esDuenoDelAlta(usuarioId: string, cuentaId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: duenosDeEmpresas.id })
      .from(duenosDeEmpresas)
      .innerJoin(empresas, eq(empresas.id, duenosDeEmpresas.empresaId))
      .innerJoin(cuentas, eq(cuentas.id, empresas.cuentaId))
      .where(
        and(
          eq(duenosDeEmpresas.usuarioId, usuarioId),
          isNull(duenosDeEmpresas.retiradoEn),
          eq(cuentas.id, cuentaId),
          sql`${duenosDeEmpresas.designadoEn} <= coalesce(${cuentas.altaTerminadaEn}, now())`,
        ),
      )
      .limit(1);
    return filas.length > 0;
  }
}
