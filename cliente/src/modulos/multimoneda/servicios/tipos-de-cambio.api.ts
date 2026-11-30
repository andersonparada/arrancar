import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Un día del reporte: el tipo vigente y de dónde salió. Los decimales viajan como texto. */
export interface FilaDeTipoDeCambio {
  fecha: string;
  moneda: string;
  /** Quetzales por una unidad de la moneda. */
  referencia: string;
  compra: string | null;
  venta: string | null;
  convencion: 'quetzales_por_unidad' | 'usd_por_unidad' | 'unidades_por_usd' | null;
  dolarUsado: string | null;
  origen: 'banguat' | 'manual';
}

export interface ReporteDeTiposDeCambio {
  moneda: string;
  desde: string;
  hasta: string;
  /** «Banco de Guatemala»: la leyenda que debe llevar todo reporte de tipos. */
  fuente: string;
  filas: FilaDeTipoDeCambio[];
}

/** Moneda y rango del reporte (el mismo filtro de la pantalla y del Excel). */
export interface FiltroDeTiposDeCambio {
  moneda: string;
  desde: string;
  hasta: string;
  [clave: string]: string;
}

const RUTA = '/multimoneda/tipos-de-cambio';

/** «Tipos de cambio» es de solo lectura: el reporte y su Excel. */
export class ApiReporteDeTiposDeCambio {
  constructor(private readonly http: ClienteHttp) {}

  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  reporte(filtro: FiltroDeTiposDeCambio) {
    return this.http.obtener<ReporteDeTiposDeCambio>(RUTA, filtro);
  }
}

export const apiReporteDeTiposDeCambio = new ApiReporteDeTiposDeCambio(clienteHttp);
