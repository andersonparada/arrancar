import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type {
  Castigo,
  ConsultaDeCastigos,
  PaginaDeCastigos,
  PropuestaDeCastigo,
  SolicitudDeCastigo,
  SolicitudDeRecuperacion,
} from './tipos-de-castigos';

export type * from './tipos-de-castigos';

const RUTA = '/cuentas-por-cobrar';

/** Castigos de cartera, sus recuperaciones y el archivo del respaldo. */
export class ApiCastigos {
  constructor(private readonly http: ClienteHttp) {}

  listar(consulta: ConsultaDeCastigos) {
    return this.http.obtener<PaginaDeCastigos>(`${RUTA}/castigos`, { ...consulta });
  }

  obtener(id: string) {
    return this.http.obtener<Castigo>(`${RUTA}/castigos/${id}`);
  }

  /** Sin monto, la propuesta es por todo lo que se debe; sin fecha, el aviso de ISR es el de hoy. */
  proponer(cargoId: string, { monto, fecha }: { monto?: string; fecha?: string } = {}) {
    const consulta = { cargoId, ...(monto ? { monto } : {}), ...(fecha ? { fecha } : {}) };
    return this.http.obtener<PropuestaDeCastigo>(`${RUTA}/castigos/propuesta`, consulta);
  }

  registrar(solicitud: SolicitudDeCastigo) {
    return this.http.crear<Castigo>(`${RUTA}/castigos`, solicitud);
  }

  adjuntar(id: string, archivo: File) {
    return this.http.subir<Castigo>(`${RUTA}/castigos/${id}/archivo`, archivo);
  }

  /** La dirección del archivo, que el navegador abre con la sesión de la cookie. */
  direccionDelArchivo(id: string): string {
    return `/api${RUTA}/castigos/${id}/archivo`;
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Castigo>(`${RUTA}/castigos/${id}/anular`, { motivo });
  }

  recuperar(id: string, solicitud: SolicitudDeRecuperacion) {
    return this.http.crear<Castigo>(`${RUTA}/castigos/${id}/recuperaciones`, solicitud);
  }

  anularRecuperacion(id: string, motivo: string) {
    return this.http.crear<Castigo>(`${RUTA}/recuperaciones/${id}/anular`, { motivo });
  }
}

export const apiCastigos = new ApiCastigos(clienteHttp);
