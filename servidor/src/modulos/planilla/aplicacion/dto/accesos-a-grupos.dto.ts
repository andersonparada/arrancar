/** Un usuario de la empresa, para elegirlo en la ventana de accesos. */
export interface UsuarioParaAccesosDto {
  usuarioId: string;
  usuario: string;
  nombres: string;
  apellidos: string;
  roles: string[];
  /** Ya ve todos los grupos por su acceso total o por `ver-todos`: no necesita asignaciones. */
  veTodos: boolean;
}

/** Un grupo de pago de la empresa, con quiénes tienen acceso, para la ventana de accesos. */
export interface GrupoParaAsignarDto {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  usuarioIds: string[];
}

/** Un usuario de la empresa tal como se guarda en la auditoría. */
export interface MiembroDeLaEmpresa {
  usuarioId: string;
  usuario: string;
  nombres: string;
  apellidos: string;
}
