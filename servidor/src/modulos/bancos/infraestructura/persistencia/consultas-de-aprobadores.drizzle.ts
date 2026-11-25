import { and, count, eq, exists, ne, or } from 'drizzle-orm';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import {
  usuarioPermisos,
  usuarioRoles,
} from '../../../core/autorizacion/infraestructura/persistencia/permisos-de-usuario.tablas.js';
import { rolPermisos, roles } from '../../../core/autorizacion/infraestructura/persistencia/roles.tablas.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { PERMISO_DE_APROBAR } from '../../aplicacion/acciones-de-solicitud.js';
import type { ConsultasDeAprobadores } from '../../aplicacion/puertos/consultas-de-aprobadores.js';

/** El usuario tiene el permiso asignado directamente en la cuenta. */
const conElPermisoDirecto = (cuentaId: string) =>
  transaccionEnCurso()
    .select({ uno: usuarioPermisos.usuarioId })
    .from(usuarioPermisos)
    .where(
      and(
        eq(usuarioPermisos.usuarioId, usuarios.id),
        eq(usuarioPermisos.cuentaId, cuentaId),
        eq(usuarioPermisos.permiso, PERMISO_DE_APROBAR),
      ),
    );

/** El usuario tiene un rol de la cuenta con acceso total o con el permiso. */
const conElPermisoPorRol = (cuentaId: string) =>
  transaccionEnCurso()
    .select({ uno: usuarioRoles.usuarioId })
    .from(usuarioRoles)
    .innerJoin(roles, eq(roles.id, usuarioRoles.rolId))
    .leftJoin(rolPermisos, and(eq(rolPermisos.rolId, roles.id), eq(rolPermisos.permiso, PERMISO_DE_APROBAR)))
    .where(
      and(
        eq(usuarioRoles.usuarioId, usuarios.id),
        eq(usuarioRoles.cuentaId, cuentaId),
        or(eq(roles.accesoTotal, true), eq(rolPermisos.permiso, PERMISO_DE_APROBAR)),
      ),
    );

/**
 * Cuenta a quienes pueden aprobar leyendo los roles y permisos de la cuenta (`core`). Es solo para el aviso A-9: quien
 * decide si se puede aprobar es el guardia de la ruta, con los permisos de la sesión.
 */
export class ConsultasDeAprobadoresDrizzle implements ConsultasDeAprobadores {
  async contarQuePuedenAprobar({ cuentaId, empresaId, usuarioId }: Operador): Promise<number> {
    const [fila] = await transaccionEnCurso()
      .select({ total: count() })
      .from(usuarios)
      .innerJoin(empresaUsuarios, eq(empresaUsuarios.usuarioId, usuarios.id))
      .where(
        and(
          eq(empresaUsuarios.empresaId, empresaId),
          eq(usuarios.activo, true),
          eq(usuarios.esSuperacceso, false),
          ne(usuarios.id, usuarioId),
          or(exists(conElPermisoDirecto(cuentaId)), exists(conElPermisoPorRol(cuentaId))),
        ),
      );
    return fila?.total ?? 0;
  }
}
