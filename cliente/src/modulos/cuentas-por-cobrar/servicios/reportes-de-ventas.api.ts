import { clienteHttp, type ClienteHttp, type Consulta } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

export type * from './tipos-de-reportes-de-ventas';

const RUTA = '/cuentas-por-cobrar/reportes';

/** Los reportes de ventas, caja y auditoría: la pantalla y su Excel piden lo mismo con los mismos filtros. */
export class ApiReportesDeVentas {
  constructor(private readonly http: ClienteHttp) {}

  ver<Salida>(reporte: string, consulta: Consulta) {
    return this.http.obtener<Salida>(`${RUTA}/${reporte}`, consulta);
  }

  exportar(reporte: string, consulta: Consulta) {
    return intercambioDe(this.http, `${RUTA}/${reporte}`).exportar(consulta);
  }
}

export const apiReportesDeVentas = new ApiReportesDeVentas(clienteHttp);
