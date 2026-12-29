import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface DatosDeFormaConCertificador {
  nombre: string;
  conexionId: string;
  tipoDte: string;
  localidadId: string;
  admiteCredito: boolean;
  aplicaATodasLasCajas: boolean;
  aplicaATodosLosUsuarios: boolean;
  cajas: string[];
  usuarios: string[];
}

export interface FormaConCertificador extends DatosDeFormaConCertificador {
  id: string;
  activa: boolean;
}

/** Lo que la forma necesita saber de cada conexión con un certificador; la lista la administra Factura electrónica. */
export interface ConexionParaLaForma {
  id: string;
  nombre: string;
  certificadorNombre: string;
  uso: string;
  estado: string;
  esDePractica: boolean;
}

const RUTA = '/cuentas-por-cobrar/formas-con-certificador';

export class ApiFormasConCertificador {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<FormaConCertificador[]>(RUTA);
  }

  crear(datos: DatosDeFormaConCertificador) {
    return this.http.crear<FormaConCertificador>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeFormaConCertificador) {
    return this.http.reemplazar<FormaConCertificador>(`${RUTA}/${id}`, datos);
  }

  cambiarEstado(id: string, activa: boolean) {
    return this.http.reemplazar<FormaConCertificador>(`${RUTA}/${id}/estado`, { activa });
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  conexiones() {
    return this.http.obtener<ConexionParaLaForma[]>('/facturacion-fel/conexiones');
  }
}

export const apiFormasConCertificador = new ApiFormasConCertificador(clienteHttp);
