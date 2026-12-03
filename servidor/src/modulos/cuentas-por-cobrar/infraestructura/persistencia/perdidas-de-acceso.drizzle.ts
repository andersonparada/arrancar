import { and, gt, inArray, sql } from 'drizzle-orm';
import { auditoria } from '../../../core/compartido/infraestructura/persistencia/auditoria.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PerdidasDeAcceso } from '../../aplicacion/puertos/puertos-de-autorizacion.js';

/** Lo que el core audita cuando alguien pierde acceso: roles, permisos, empresas, el rol mismo y la inactivación. */
const RECURSOS = [
  'core.roles-de-usuario',
  'core.permisos-de-usuario',
  'core.permisos-de-rol',
  'core.empresas-de-usuario',
  'core.roles',
  'core.usuarios',
];
const ACCIONES = ['quitar', 'eliminar', 'inactivar'];

/**
 * Lee la auditoría de la cuenta (la limita la transacción por RLS). Es conservador: cuenta cualquier pérdida de la
 * cuenta, no solo de la empresa, porque roles y permisos son de la cuenta.
 */
export class PerdidasDeAccesoDrizzle implements PerdidasDeAcceso {
  async huboPerdidaReciente(dias: number): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: auditoria.id })
      .from(auditoria)
      .where(
        and(
          inArray(auditoria.recurso, RECURSOS),
          inArray(auditoria.accion, ACCIONES as never[]),
          gt(auditoria.creadoEn, sql`now() - make_interval(days => ${dias})`),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }
}
