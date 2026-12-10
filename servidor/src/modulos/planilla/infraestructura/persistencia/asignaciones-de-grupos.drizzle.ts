import { and, asc, eq, type SQL } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { empresaUsuarios } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import type { MiembroDeLaEmpresa } from '../../aplicacion/dto/accesos-a-grupos.dto.js';
import type {
  AsignacionDeGrupo,
  AsignacionesDeGrupos,
  ConsultasDeAccesosAGrupos,
  UsuarioConAcceso,
} from '../../aplicacion/puertos/asignaciones-de-grupos.js';
import { accesosAGruposDePago } from './accesos-a-grupos-de-pago.tablas.js';
import { gruposDePago } from './grupos-de-pago.tablas.js';

const columnasDeMiembro = {
  usuarioId: usuarios.id,
  usuario: usuarios.usuario,
  nombres: usuarios.nombres,
  apellidos: usuarios.apellidos,
};

/**
 * La tabla de accesos solo tiene seguridad por empresa; las escrituras solo las deja pasar la base de datos dentro de
 * la ventana de asignación, y las lecturas cruzan con `grupos_de_pago` (ya abierta en ella).
 */
export class AsignacionesDeGruposDrizzle implements AsignacionesDeGrupos {
  miembros(): Promise<MiembroDeLaEmpresa[]> {
    return this.consultaDeMiembros();
  }

  async miembro(usuarioId: string): Promise<MiembroDeLaEmpresa | null> {
    return (await this.consultaDeMiembros(eq(usuarios.id, usuarioId)))[0] ?? null;
  }

  todas(): Promise<AsignacionDeGrupo[]> {
    return transaccionEnCurso()
      .select({ usuarioId: accesosAGruposDePago.usuarioId, grupoDePagoId: accesosAGruposDePago.grupoDePagoId })
      .from(accesosAGruposDePago)
      .innerJoin(gruposDePago, eq(gruposDePago.id, accesosAGruposDePago.grupoDePagoId));
  }

  async grupoIdsDelUsuario(usuarioId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .select({ grupoDePagoId: accesosAGruposDePago.grupoDePagoId })
      .from(accesosAGruposDePago)
      .innerJoin(gruposDePago, eq(gruposDePago.id, accesosAGruposDePago.grupoDePagoId))
      .where(eq(accesosAGruposDePago.usuarioId, usuarioId));
    return filas.map((fila) => fila.grupoDePagoId);
  }

  async asignar({ usuarioId, grupoDePagoId }: AsignacionDeGrupo): Promise<void> {
    await transaccionEnCurso()
      .insert(accesosAGruposDePago)
      .values({ empresaId: deLaTransaccion.empresa(), usuarioId, grupoDePagoId });
  }

  async quitar({ usuarioId, grupoDePagoId }: AsignacionDeGrupo): Promise<void> {
    await transaccionEnCurso()
      .delete(accesosAGruposDePago)
      .where(and(eq(accesosAGruposDePago.usuarioId, usuarioId), eq(accesosAGruposDePago.grupoDePagoId, grupoDePagoId)));
  }

  private consultaDeMiembros(filtro?: SQL): Promise<MiembroDeLaEmpresa[]> {
    return transaccionEnCurso()
      .select(columnasDeMiembro)
      .from(empresaUsuarios)
      .innerJoin(usuarios, eq(usuarios.id, empresaUsuarios.usuarioId))
      .where(and(eq(empresaUsuarios.empresaId, deLaTransaccion.empresa()), filtro))
      .orderBy(asc(usuarios.usuario));
  }
}

/** El `join` con `grupos_de_pago` aplica su alcance: nunca aparece un grupo que el operador no ve. */
export class ConsultasDeAccesosAGruposDrizzle implements ConsultasDeAccesosAGrupos {
  async usuariosConAcceso(grupoDePagoId: string): Promise<UsuarioConAcceso[]> {
    return transaccionEnCurso()
      .select({ usuarioId: accesosAGruposDePago.usuarioId, usuario: usuarios.usuario })
      .from(accesosAGruposDePago)
      .innerJoin(gruposDePago, eq(gruposDePago.id, accesosAGruposDePago.grupoDePagoId))
      .innerJoin(usuarios, eq(usuarios.id, accesosAGruposDePago.usuarioId))
      .where(eq(accesosAGruposDePago.grupoDePagoId, grupoDePagoId))
      .orderBy(asc(usuarios.usuario));
  }
}
