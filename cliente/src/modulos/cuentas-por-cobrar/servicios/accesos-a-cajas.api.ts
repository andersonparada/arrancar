import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Un usuario de la empresa al que se le pueden asignar cajas. */
export interface UsuarioParaAccesos {
  usuarioId: string;
  usuario: string;
  nombres: string;
  apellidos: string;
  roles: string[];
  /** Ya ve todas las cajas por su acceso total o por «ver todas»: no necesita asignaciones. */
  veTodas: boolean;
}

/** Una caja de la empresa (también inactiva) con quiénes tienen acceso. */
export interface CajaParaAsignar {
  id: string;
  clase: 'con_turno' | 'directa';
  nombre: string;
  localidadNombre: string | null;
  activa: boolean;
  usuarioIds: string[];
}

/** Un usuario que tiene acceso a una caja. */
export interface UsuarioConAcceso {
  usuarioId: string;
  usuario: string;
}

/** Una caja asignada cuya bodega el usuario no tiene. */
export interface AvisoDeAcceso {
  codigo: 'usuario_sin_bodega_de_la_caja';
  cajaId: string;
  mensaje: string;
}

const RUTA = '/cuentas-por-cobrar/cajas';

export class ApiAccesosACajas {
  constructor(private readonly http: ClienteHttp) {}

  listarCajas() {
    return this.http.obtener<CajaParaAsignar[]>(`${RUTA}/accesos/cajas`);
  }

  listarUsuarios() {
    return this.http.obtener<UsuarioParaAccesos[]>(`${RUTA}/accesos/usuarios`);
  }

  /** Los ids de todas las cajas del usuario. */
  obtenerDeUsuario(usuarioId: string) {
    return this.http.obtener<string[]>(`${RUTA}/accesos/${usuarioId}`);
  }

  /** Deja al usuario con exactamente estas cajas. */
  reemplazarDeUsuario(usuarioId: string, cajaIds: string[]) {
    return this.http.reemplazar<{ cajaIds: string[] }>(`${RUTA}/accesos/${usuarioId}`, { cajaIds });
  }

  avisosDeUsuario(usuarioId: string) {
    return this.http.obtener<AvisoDeAcceso[]>(`${RUTA}/accesos/${usuarioId}/avisos`);
  }

  usuariosDeCaja(cajaId: string) {
    return this.http.obtener<UsuarioConAcceso[]>(`${RUTA}/${cajaId}/usuarios`);
  }
}

export const apiAccesosACajas = new ApiAccesosACajas(clienteHttp);
