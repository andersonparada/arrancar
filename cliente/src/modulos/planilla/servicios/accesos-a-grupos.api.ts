import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Un usuario de la empresa al que se le pueden asignar grupos. */
export interface UsuarioParaAccesos {
  usuarioId: string;
  usuario: string;
  nombres: string;
  apellidos: string;
  roles: string[];
  /** Ya ve todos los grupos de pago por su permiso: no necesita asignaciones. */
  veTodos: boolean;
}

/** Un grupo de pago de la empresa (también inactivo) con quiénes tienen acceso. */
export interface GrupoParaAsignar {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
  usuarioIds: string[];
}

/** Un usuario que tiene acceso a un grupo de pago. */
export interface UsuarioConAcceso {
  usuarioId: string;
  usuario: string;
}

const RUTA = '/planilla/grupos-de-pago';

export class ApiAccesosAGrupos {
  constructor(private readonly http: ClienteHttp) {}

  listarGrupos() {
    return this.http.obtener<GrupoParaAsignar[]>(`${RUTA}/accesos/grupos`);
  }

  listarUsuarios() {
    return this.http.obtener<UsuarioParaAccesos[]>(`${RUTA}/accesos/usuarios`);
  }

  /** Los ids de todos los grupos de pago del usuario. */
  obtenerDeUsuario(usuarioId: string) {
    return this.http.obtener<string[]>(`${RUTA}/accesos/${usuarioId}`);
  }

  /** Deja al usuario con exactamente estos grupos de pago. */
  reemplazarDeUsuario(usuarioId: string, grupoIds: string[]) {
    return this.http.reemplazar<{ grupoIds: string[] }>(`${RUTA}/accesos/${usuarioId}`, { grupoIds });
  }

  usuariosDeGrupo(grupoId: string) {
    return this.http.obtener<UsuarioConAcceso[]>(`${RUTA}/${grupoId}/usuarios`);
  }
}

export const apiAccesosAGrupos = new ApiAccesosAGrupos(clienteHttp);
