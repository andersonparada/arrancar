import { clienteHttp, type ClienteHttp, type Consulta } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type {
  CompensacionConDetalle,
  ConsultaDeCompensaciones,
  PaginaDeCompensaciones,
  PropuestaDeCompensacion,
  ReporteDeCompensaciones,
  SolicitudDeAnulacion,
  SolicitudDeCompensacion,
} from './tipos-de-compensaciones';

export type * from './tipos-de-compensaciones';

const RUTA = '/cuentas-por-cobrar/compensaciones';

/** Compensar lo que se le debe a una persona o empresa con lo que ella debe. */
export class ApiCompensaciones {
  constructor(private readonly http: ClienteHttp) {}

  listar(consulta: ConsultaDeCompensaciones) {
    return this.http.obtener<PaginaDeCompensaciones>(RUTA, { ...consulta });
  }

  obtener(id: string) {
    return this.http.obtener<CompensacionConDetalle>(`${RUTA}/${id}`);
  }

  anular(id: string, solicitud: SolicitudDeAnulacion) {
    return this.http.crear<CompensacionConDetalle>(`${RUTA}/${id}/anular`, solicitud);
  }

  adjuntar(id: string, archivo: File) {
    return this.http.subir<CompensacionConDetalle>(`${RUTA}/${id}/archivo`, archivo);
  }

  /** La dirección del archivo, que el navegador abre con la sesión de la cookie. */
  direccionDelArchivo(id: string): string {
    return `/api${RUTA}/${id}/archivo`;
  }

  reporte(consulta: Consulta) {
    return this.http.obtener<ReporteDeCompensaciones>(`${RUTA}/reporte`, consulta);
  }

  exportarReporte(consulta: Consulta) {
    return intercambioDe(this.http, `${RUTA}/reporte`).exportar(consulta);
  }

  proponer(clienteId: string) {
    return this.http.obtener<PropuestaDeCompensacion>(`${RUTA}/propuesta`, { clienteId });
  }

  registrar(solicitud: SolicitudDeCompensacion) {
    return this.http.crear<CompensacionConDetalle>(RUTA, solicitud);
  }
}

export const apiCompensaciones = new ApiCompensaciones(clienteHttp);
