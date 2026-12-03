import { and, desc, eq, gt, inArray, or, sql } from 'drizzle-orm';
import { auditoria } from '../../../core/compartido/infraestructura/persistencia/auditoria.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { NovedadesDeAcceso } from '../../aplicacion/puertos/puertos-de-autorizacion.js';

type Consulta = Parameters<NovedadesDeAcceso['huboNovedadReciente']>[0];

const desde = (dias: number) => sql`now() - make_interval(days => ${dias})`;

/**
 * Lee la creación del usuario y la auditoría de la cuenta (la limita la transacción por RLS). Es conservador: un rol
 * que recibe el permiso o el acceso total cuenta para todos, porque la auditoría del rol no dice quién lo tiene.
 */
export class NovedadesDeAccesoDrizzle implements NovedadesDeAcceso {
  async huboNovedadReciente(consulta: Consulta): Promise<boolean> {
    const resultados = [
      await this.fueCreado(consulta),
      await this.recibioAcceso(consulta),
      await this.leSuplantaronLaContrasena(consulta),
    ];
    return resultados.some(Boolean);
  }

  private async fueCreado({ usuarioId, dias }: Consulta): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: usuarios.id })
      .from(usuarios)
      .where(and(eq(usuarios.id, usuarioId), gt(usuarios.creadoEn, desde(dias))))
      .limit(1);
    return filas.length > 0;
  }

  private async recibioAcceso({ usuarioId, permiso, dias }: Consulta): Promise<boolean> {
    const alUsuario = and(
      inArray(auditoria.recurso, ['core.roles-de-usuario', 'core.permisos-de-usuario']),
      eq(auditoria.registroId, usuarioId),
    );
    const alRol = and(
      eq(auditoria.recurso, 'core.permisos-de-rol'),
      or(sql`${auditoria.anterior}->>'permiso' = ${permiso}`, sql`${auditoria.anterior}->>'accesoTotal' = 'true'`),
    );
    const filas = await transaccionEnCurso()
      .select({ id: auditoria.id })
      .from(auditoria)
      .where(and(eq(auditoria.accion, 'asignar'), or(alUsuario, alRol), gt(auditoria.creadoEn, desde(dias))))
      .limit(1);
    return filas.length > 0;
  }

  /**
   * Vale el último cambio, sin ventana de tiempo (decisión del 2026-12-02): si lo hizo otra persona, incluido quien
   * lo creó, la contraseña no es suya hasta que la cambie él mismo.
   */
  private async leSuplantaronLaContrasena({ usuarioId }: Consulta): Promise<boolean> {
    const [ultimo] = await transaccionEnCurso()
      .select({ autor: auditoria.usuarioId })
      .from(auditoria)
      .where(
        and(
          eq(auditoria.recurso, 'core.usuarios'),
          eq(auditoria.registroId, usuarioId),
          eq(auditoria.accion, 'cambiar_contrasena'),
        ),
      )
      .orderBy(desc(auditoria.creadoEn))
      .limit(1);
    return !!ultimo && ultimo.autor !== usuarioId;
  }
}
