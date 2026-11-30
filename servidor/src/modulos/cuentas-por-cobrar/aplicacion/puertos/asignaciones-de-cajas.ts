import type { MiembroDeLaEmpresa } from '../dto/accesos-a-cajas.dto.js';

/** Un acceso: el usuario puede usar la caja. */
export interface AsignacionDeCaja {
  usuarioId: string;
  cajaId: string;
}

/**
 * Lecturas y escrituras de `cuentas_por_cobrar.accesos_a_cajas` para la ventana de accesos.
 * Solo se usan con el operador «para asignar» (ver `operadorParaAsignar`).
 */
export interface AsignacionesDeCajas {
  /** Los usuarios que trabajan en la empresa del operador, ordenados por usuario. */
  miembros(): Promise<MiembroDeLaEmpresa[]>;
  /** `null` si el usuario no trabaja en la empresa del operador. */
  miembro(usuarioId: string): Promise<MiembroDeLaEmpresa | null>;
  /** Todos los accesos de la empresa. */
  todas(): Promise<AsignacionDeCaja[]>;
  cajaIdsDelUsuario(usuarioId: string): Promise<string[]>;
  asignar(asignacion: AsignacionDeCaja): Promise<void>;
  quitar(asignacion: AsignacionDeCaja): Promise<void>;
}
