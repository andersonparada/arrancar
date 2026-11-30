import type { ClaseDeCaja } from '../../dominio/caja.js';

/** Un usuario de la empresa, para elegirlo en la ventana de accesos. */
export interface UsuarioParaAccesosDto {
  usuarioId: string;
  usuario: string;
  nombres: string;
  apellidos: string;
  roles: string[];
  /** Ya ve todas las cajas por su acceso total o por `ver-todas`: no necesita asignaciones. */
  veTodas: boolean;
}

/** Una caja de la empresa, con quiénes tienen acceso, para la ventana de accesos. */
export interface CajaParaAsignarDto {
  id: string;
  nombre: string;
  clase: ClaseDeCaja;
  localidadNombre: string | null;
  activa: boolean;
  usuarioIds: string[];
}

/** Un usuario de la empresa tal como se guarda en la auditoría. */
export interface MiembroDeLaEmpresa {
  usuarioId: string;
  usuario: string;
  nombres: string;
  apellidos: string;
}
