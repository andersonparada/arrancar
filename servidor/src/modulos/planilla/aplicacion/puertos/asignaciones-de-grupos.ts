import type { MiembroDeLaEmpresa } from '../dto/accesos-a-grupos.dto.js';

/** Un acceso: el usuario puede usar el grupo de pago. */
export interface AsignacionDeGrupo {
  usuarioId: string;
  grupoDePagoId: string;
}

/** Un usuario con acceso a un grupo de pago. */
export interface UsuarioConAcceso {
  usuarioId: string;
  /** Su nombre de usuario, para la auditoría. */
  usuario: string;
}

/** Lecturas de los accesos de un grupo (`planilla.accesos_a_grupos_de_pago`) con el alcance del operador. */
export interface ConsultasDeAccesosAGrupos {
  /** Los usuarios asignados al grupo; vacío si el operador no lo ve. */
  usuariosConAcceso(grupoDePagoId: string): Promise<UsuarioConAcceso[]>;
}

/**
 * Lecturas y escrituras de `planilla.accesos_a_grupos_de_pago` para la ventana de accesos.
 * Solo se usan con el operador «para asignar» (ver `operadorParaAsignar`).
 */
export interface AsignacionesDeGrupos {
  /** Los usuarios que trabajan en la empresa del operador, ordenados por usuario. */
  miembros(): Promise<MiembroDeLaEmpresa[]>;
  /** `null` si el usuario no trabaja en la empresa del operador. */
  miembro(usuarioId: string): Promise<MiembroDeLaEmpresa | null>;
  /** Todos los accesos de la empresa. */
  todas(): Promise<AsignacionDeGrupo[]>;
  grupoIdsDelUsuario(usuarioId: string): Promise<string[]>;
  asignar(asignacion: AsignacionDeGrupo): Promise<void>;
  quitar(asignacion: AsignacionDeGrupo): Promise<void>;
}
