import { and, eq } from 'drizzle-orm';
import { bd } from '../../core/base-datos/conexion.js';
import { empresaUsuarios } from '../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { resolutorDeAccesoDeUsuarios } from '../../core/identidad/contexto.js';
import { usuarios } from '../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { QuienesResuelven } from '../aplicacion/puertos/quienes-resuelven.js';

/** Los permisos salen del mismo cálculo que arma la sesión. */
export class QuienesResuelvenEnIdentidad implements QuienesResuelven {
  async conElPermiso(empresaId: string, permiso: string): Promise<string[]> {
    const miembros = await bd
      .select({ id: usuarios.id, usuario: usuarios.usuario })
      .from(empresaUsuarios)
      .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
      .where(
        and(eq(empresaUsuarios.empresaId, empresaId), eq(usuarios.activo, true), eq(usuarios.esSuperacceso, false)),
      );
    const conPermiso: string[] = [];
    for (const miembro of miembros) {
      const sesion = { id: miembro.id, usuario: miembro.usuario, nombre: '', esSuperacceso: false };
      const acceso = await resolutorDeAccesoDeUsuarios.resolver(sesion, empresaId);
      if (acceso?.permisos.has(permiso)) conPermiso.push(miembro.id);
    }
    return conPermiso;
  }
}
