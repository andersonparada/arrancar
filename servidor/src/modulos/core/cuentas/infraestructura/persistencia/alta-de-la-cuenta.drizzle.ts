import { and, asc, eq, inArray, isNull, or, sql } from 'drizzle-orm';
import { roles } from '../../../autorizacion/infraestructura/persistencia/roles.tablas.js';
import { usuarioRoles } from '../../../autorizacion/infraestructura/persistencia/permisos-de-usuario.tablas.js';
import type { EstadoDelAlta } from '../../../compartido/aplicacion/alta-de-la-cuenta.js';
import { contextoEnCurso, transaccionEnCurso } from '../../../compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { contrasenasPuestasPorLaEmpresa } from '../../../identidad/infraestructura/persistencia/avisos.tablas.js';
import { usuarios } from '../../../identidad/infraestructura/persistencia/usuarios.tablas.js';
import { cuentas } from './cuentas.tablas.js';

/** Las cuentas en las que el usuario tiene un rol con acceso total: de ellas es propietario. */
const cuentasConAccesoTotal = (usuarioId: string) =>
  transaccionEnCurso()
    .select({ cuentaId: usuarioRoles.cuentaId })
    .from(usuarioRoles)
    .innerJoin(roles, eq(roles.id, usuarioRoles.rolId))
    .where(and(eq(usuarioRoles.usuarioId, usuarioId), eq(roles.accesoTotal, true)));

/** De qué altas es propietario: la que se le abrió a él; el acceso total solo cuenta si la cuenta no tiene a nadie. */
const altasDe = (usuarioId: string) =>
  or(
    eq(cuentas.propietarioDelAltaId, usuarioId),
    and(isNull(cuentas.propietarioDelAltaId), inArray(cuentas.id, cuentasConAccesoTotal(usuarioId))),
  );

export class AltaDeLaCuentaDrizzle implements EstadoDelAlta {
  /**
   * Bloquea la fila de la cuenta hasta el final de la transacción: lo que soporte haga «durante el alta» no puede
   * confirmarse después de que el propietario la termine.
   */
  async estaTerminada(cuentaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ terminada: cuentas.altaTerminadaEn })
      .from(cuentas)
      .where(eq(cuentas.id, cuentaId))
      .for('share');
    return !!fila?.terminada;
  }

  async tieneContrasenaPendiente(usuarioId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ pendiente: usuarios.debeCambiarContrasena })
      .from(usuarios)
      .where(eq(usuarios.id, usuarioId));
    return !!fila?.pendiente;
  }

  /**
   * Quien cambia su propia contraseña puede terminar un alta: toma sus cuentas en exclusiva desde el principio (subir
   * después de compartido a exclusivo se interbloquea), siempre en el mismo orden. Espera a las escrituras en curso y
   * hace esperar a las nuevas.
   */
  async bloquearParaElCambioPropio(cuentaIds: readonly string[]): Promise<void> {
    await transaccionEnCurso()
      .select({ id: cuentas.id })
      .from(cuentas)
      .where(inArray(cuentas.id, [...cuentaIds]))
      .orderBy(asc(cuentas.id))
      .for('no key update');
  }

  /**
   * Termina las altas abiertas del usuario entre las cuentas indicadas (aquellas donde se puede anular a los demás).
   * Las que no estén quedan abiertas y le pedirán el cambio al entrar.
   * @returns las cuentas que terminaron su alta con este cambio de contraseña.
   */
  async terminarLasDelPropietario(usuarioId: string, cuentaIds: readonly string[]): Promise<string[]> {
    const tx = transaccionEnCurso();
    const terminadas = await tx
      .update(cuentas)
      // La hora de ahora, no la del inicio de la transacción: todo lo que esperó la cuenta queda como anterior.
      .set({ altaTerminadaEn: sql`clock_timestamp()` })
      .where(and(isNull(cuentas.altaTerminadaEn), inArray(cuentas.id, [...cuentaIds]), altasDe(usuarioId)))
      .returning({ id: cuentas.id });
    await tx
      .update(cuentas)
      .set({ propietarioYaExistia: true })
      .where(and(isNull(cuentas.altaTerminadaEn), eq(cuentas.propietarioDelAltaId, usuarioId)));
    return terminadas.map((cuenta) => cuenta.id);
  }

  /** Si le abrieron una cuenta que todavía espera su cambio de contraseña, aunque la suya ya no sea temporal. */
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

  /** La regla vive en la base (`core.soporte_puede_recuperar`), que también la usa el alta de otra cuenta. */
  async soportePuedeRecuperar(usuarioId: string, cuentaId: string): Promise<boolean> {
    const { rows } = await transaccionEnCurso().execute<{ puede: boolean }>(
      sql`select core.soporte_puede_recuperar(${usuarioId}::uuid, ${cuentaId}::uuid) as puede`,
    );
    return rows[0]!.puede;
  }

  /** La misma regla, para todos los de la cuenta a la vez. */
  async recuperablesPorSoporte(cuentaId: string): Promise<string[]> {
    const { rows } = await transaccionEnCurso().execute<{ id: string }>(
      sql`select distinct usuario_id as id from core.usuario_roles
           where cuenta_id = ${cuentaId}::uuid and core.soporte_puede_recuperar(usuario_id, cuenta_id)`,
    );
    return rows.map((fila) => fila.id);
  }

  /**
   * Deja dicho que alguien de la empresa con acceso total le puso contraseña. Solo cuenta con el alta ya terminada.
   * Nunca la llama soporte (la base lo rechaza).
   */
  async anotarContrasenaDeLaEmpresa(usuarioId: string): Promise<void> {
    const { cuentaId, usuarioId: autorId } = contextoEnCurso();
    if (!(await this.estaTerminada(cuentaId)) || !(await this.tieneAccesoTotal(autorId!, cuentaId))) return;
    await transaccionEnCurso()
      .insert(contrasenasPuestasPorLaEmpresa)
      .values({ cuentaId, usuarioId })
      .onConflictDoUpdate({
        target: [contrasenasPuestasPorLaEmpresa.cuentaId, contrasenasPuestasPorLaEmpresa.usuarioId],
        set: { puestaEn: sql`now()` },
      });
  }
}
