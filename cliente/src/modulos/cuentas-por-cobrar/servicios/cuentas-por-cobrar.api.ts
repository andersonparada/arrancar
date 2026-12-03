import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  CambioDeCondiciones,
  CambioDeVencimiento,
  CondicionesDeCredito,
  ConsultaDeDocumentos,
  DatosDeContrasena,
  DocumentoPorCobrar,
  PaginaDeDocumentos,
} from './tipos';

export type * from './tipos';

const RUTA = '/cuentas-por-cobrar';
const RUTA_DE_DOCUMENTOS = `${RUTA}/documentos`;

export class ApiCuentasPorCobrar {
  constructor(private readonly http: ClienteHttp) {}

  listar(consulta: ConsultaDeDocumentos) {
    return this.http.obtener<PaginaDeDocumentos>(RUTA_DE_DOCUMENTOS, consulta);
  }

  obtener(id: string) {
    return this.http.obtener<DocumentoPorCobrar>(`${RUTA_DE_DOCUMENTOS}/${id}`);
  }

  cambiarVencimiento(id: string, vencimiento: string) {
    return this.http.reemplazar<CambioDeVencimiento>(`${RUTA_DE_DOCUMENTOS}/${id}/vencimiento`, { vencimiento });
  }

  registrarContrasena(datos: DatosDeContrasena) {
    return this.http.reemplazar<DocumentoPorCobrar[]>(`${RUTA_DE_DOCUMENTOS}/contrasena-del-cliente`, datos);
  }

  obtenerCondiciones(clienteId: string) {
    return this.http.obtener<CondicionesDeCredito>(`${RUTA}/clientes/${clienteId}/condiciones-de-credito`);
  }

  guardarCondiciones(clienteId: string, cambio: CambioDeCondiciones) {
    return this.http.reemplazar<CondicionesDeCredito>(`${RUTA}/clientes/${clienteId}/condiciones-de-credito`, {
      ...cambio,
    });
  }
}

export const apiCuentasPorCobrar = new ApiCuentasPorCobrar(clienteHttp);
