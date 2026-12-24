import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { GrupoParaAsignarDto, UsuarioParaAccesosDto } from '../../dto/accesos-a-grupos.dto.js';
import type {
  AsignacionesDeGrupos,
  ConsultasDeAccesosAGrupos,
  UsuarioConAcceso,
} from '../../puertos/asignaciones-de-grupos.js';
import type { ConsultasGruposDePago } from '../../puertos/consultas-grupos-de-pago.js';
import { veTodosLosGrupos } from '../../ve-todos-los-grupos.js';

/** Lo que usan los casos de uso de la ventana de accesos a grupos de pago. */
export interface DependenciasDeAccesos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  consultas: ConsultasGruposDePago;
  asignaciones: AsignacionesDeGrupos;
  permisosDeUsuario: PermisosDeUsuario;
}

/** Todos los grupos de la empresa (también inactivos) con los usuarios que tienen acceso. */
export class ListarGruposParaAsignar {
  constructor(
    private readonly dependencias: Pick<DependenciasDeAccesos, 'unidadDeTrabajo' | 'consultas' | 'asignaciones'>,
  ) {}

  /** El operador debe ser el «para asignar»: solo así la base deja leer los que no tiene asignados. */
  ejecutar(operador: Operador): Promise<GrupoParaAsignarDto[]> {
    const { unidadDeTrabajo, consultas, asignaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const grupos = await consultas.listar();
      const accesos = await asignaciones.todas();
      return grupos.map(({ id, codigo, nombre, activo }) => ({
        id,
        codigo,
        nombre,
        activo,
        usuarioIds: accesos.filter((a) => a.grupoDePagoId === id).map((a) => a.usuarioId),
      }));
    });
  }
}

/** Los usuarios de la empresa con sus roles y si ya ven todos los grupos. */
export class ListarUsuariosParaAccesos {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeAccesos,
      'unidadDeTrabajo' | 'asignaciones' | 'permisosDeUsuario'
    >,
  ) {}

  ejecutar(operador: Operador): Promise<UsuarioParaAccesosDto[]> {
    const { unidadDeTrabajo, asignaciones, permisosDeUsuario } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const miembros = await asignaciones.miembros();
      return unoPorUno(miembros, async (miembro) => {
        const asignadas = await permisosDeUsuario.enCuenta(miembro.usuarioId, operador.cuentaId);
        const roles = asignadas.roles.map((rol) => rol.nombre).sort((a, b) => a.localeCompare(b, 'es'));
        return { ...miembro, roles, veTodos: veTodosLosGrupos(asignadas) };
      });
    });
  }
}

/** Los grupos asignados a un usuario de la empresa. */
export class ObtenerAccesosDeUsuario {
  constructor(private readonly dependencias: Pick<DependenciasDeAccesos, 'unidadDeTrabajo' | 'asignaciones'>) {}

  /** @throws RecursoNoEncontrado si el usuario no trabaja en la empresa. */
  ejecutar(operador: Operador, usuarioId: string): Promise<string[]> {
    const { unidadDeTrabajo, asignaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await asignaciones.miembro(usuarioId))) throw new RecursoNoEncontrado('El usuario');
      return asignaciones.grupoIdsDelUsuario(usuarioId);
    });
  }
}

/** Quién tiene acceso a un grupo de pago (para su ficha). */
export class ListarUsuariosDeGrupo {
  constructor(
    private readonly dependencias: Pick<DependenciasDeAccesos, 'unidadDeTrabajo' | 'consultas'> & {
      accesos: ConsultasDeAccesosAGrupos;
    },
  ) {}

  /** @throws RecursoNoEncontrado si no existe o el operador no lo ve. */
  ejecutar(operador: Operador, grupoDePagoId: string): Promise<UsuarioConAcceso[]> {
    const { unidadDeTrabajo, consultas, accesos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await consultas.obtener(grupoDePagoId);
      return accesos.usuariosConAcceso(grupoDePagoId);
    });
  }
}
