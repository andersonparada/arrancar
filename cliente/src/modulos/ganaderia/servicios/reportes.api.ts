import { clienteHttp, type ClienteHttp, type Consulta } from '@/modulos/core/servicios/cliente-http';
import type * as T from './reportes.tipos';

export type * from './reportes.tipos';

/** Lo que devuelve cada reporte, por su clave (la de `definiciones-de-reportes.ts`). */
export interface ReportesPorClave {
  movimientoDelHato: T.MovimientoDelHato;
  existencias: T.ExistenciasDelHato;
  conteo: T.ConteoContraElSistema;
  mortalidad: T.Mortalidad;
  cargaAnimal: T.CargaAnimal;
  ganadoAjeno: T.GanadoAjeno;
  gananciaDePeso: T.GananciaDePeso;
  indicadores: T.IndicadoresReproductivos;
  guias: T.GuiasDeMovilizacion;
  comprasYVentas: T.ComprasYVentas;
  bajas: T.BajasConSoporte;
  retiros: T.RetirosVigentes;
  balanceDeLeche: T.BalanceDeLeche;
}

const RUTA = '/ganaderia/reportes';

/** Los reportes de §13: se consultan con `reportes.ver` y se llevan a Excel con `reportes.exportar`. */
export class ApiReportes {
  constructor(private readonly http: ClienteHttp) {}

  ver<K extends keyof ReportesPorClave>(ruta: string, filtros: Consulta): Promise<ReportesPorClave[K]> {
    return this.http.obtener<ReportesPorClave[K]>(`${RUTA}/${ruta}`, filtros);
  }

  kardex(animalId: string) {
    return this.http.obtener<T.KardexDelAnimal>(`${RUTA}/kardex/${animalId}`);
  }

  /** El mismo reporte con los mismos filtros, en un Excel. */
  exportar(ruta: string, filtros: Consulta) {
    return this.http.descargar(`${RUTA}/${ruta}/exportar`, filtros);
  }
}

export const apiReportes = new ApiReportes(clienteHttp);
