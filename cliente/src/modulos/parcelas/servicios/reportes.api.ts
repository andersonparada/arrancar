import { clienteHttp, type ClienteHttp, type Consulta } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe, type IntercambioDeDatos } from '@/modulos/core/servicios/intercambio';
import type { ReportesDeParcelas } from './tipos-de-reportes';

export type ClaveDeReporte = keyof ReportesDeParcelas;

/** Las rutas del servidor de cada reporte. */
export const RUTAS_DE_REPORTES_DE_PARCELAS: Record<ClaveDeReporte, string> = {
  superficie: '/parcelas/reportes/superficie-por-localidad-y-uso',
  historialDeUsos: '/parcelas/reportes/historial-de-usos',
  contratos: '/parcelas/reportes/contratos-de-tenencia',
  calendarioDeRentas: '/parcelas/reportes/calendario-de-rentas',
  inmueblesYValores: '/parcelas/reportes/inmuebles-y-valores',
  parcelasIncompletas: '/parcelas/reportes/parcelas-incompletas',
};

/** Los reportes de Parcelas y su Excel (solo exportar, con los mismos filtros de la pantalla). */
export class ApiReportesDeParcelas {
  constructor(private readonly http: ClienteHttp) {}

  consultar<C extends ClaveDeReporte>(clave: C, filtro: Consulta): Promise<ReportesDeParcelas[C]> {
    return this.http.obtener<ReportesDeParcelas[C]>(RUTAS_DE_REPORTES_DE_PARCELAS[clave], filtro);
  }

  intercambio(clave: ClaveDeReporte): IntercambioDeDatos {
    return intercambioDe(this.http, RUTAS_DE_REPORTES_DE_PARCELAS[clave]);
  }
}

export const apiReportesDeParcelas = new ApiReportesDeParcelas(clienteHttp);
