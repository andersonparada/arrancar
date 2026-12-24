import { and, eq, inArray, isNull, or, sql } from 'drizzle-orm';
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

  /**
   * Termina las altas abiertas de las cuentas de las que es propietario: la que se le abrió a él, tenga el rol que
   * tenga, y aquellas donde tiene acceso total.
   * @returns las cuentas que terminaron su alta con este cambio de contraseña.
   */
  async terminarLasDelPropietario(usuarioId: string): Promise<string[]> {
    const suyas = or(
      eq(cuentas.propietarioDelAltaId, usuarioId),
      inArray(cuentas.id, cuentasConAccesoTotal(usuarioId)),
    );
    const terminadas = await transaccionEnCurso()
      .update(cuentas)
      .set({ altaTerminadaEn: sql`now()` })
      .where(and(isNull(cuentas.altaTerminadaEn), suyas))
      .returning({ id: cuentas.id });
    return terminadas.map((cuenta) => cuenta.id);
  }

  /** Si ya era usuario y le abrieron una cuenta que todavía espera su cambio de contraseña. */
  async debeEstrenarAlguna(usuarioId: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: cuentas.id })
      .from(cuentas)
      .where(
        and(
          eq(cuentas.propietarioDelAltaId, usuarioId),
          eq(cuentas.propietarioYaExistia, true),
          isNull(cuentas.altaTerminadaEn),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async tieneAccesoTotal(usuarioId: string, cuentaId: string): Promise<boolean> {
    const conAcceso = await cuentasConAccesoTotal(usuarioId);
    return conAcceso.some((fila) => fila.cuentaId === cuentaId);
  }

  async propietarioDelAltaConAccesoTotal(cuentaId: string): Promise<boolean> {
    const [cuenta] = await transaccionEnCurso()
      .select({ propietarioId: cuentas.propietarioDelAltaId })
      .from(cuentas)
      .where(eq(cuentas.id, cuentaId));
    return !!cuenta?.propietarioId && this.tieneAccesoTotal(cuenta.propietarioId, cuentaId);
  }

  /**
   * Propietario: tiene acceso total en la cuenta, o es dueño vigente de una de sus empresas, nombrado antes de que
   * terminara el alta (a uno nombrado después, soporte no lo puede tomar como puerta para suplantar a nadie).
   */
  async esPropietario(usuarioId: string, cuentaId: string): Promise<boolean> {
    return (await this.tieneAccesoTotal(usuarioId, cuentaId)) || this.esDuenoDelAlta(usuarioId, cuentaId);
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
