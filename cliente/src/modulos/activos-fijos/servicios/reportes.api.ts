import { clienteHttp, type ClienteHttp, type Consulta } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

const PREFIJO = '/activos-fijos/reportes';

/** Los reportes de Activos fijos son de solo lectura: cada uno se consulta y se exporta con el mismo filtro. */
export class ApiReportes {
  constructor(private readonly http: ClienteHttp) {}

  /** `ruta` es la del reporte (p. ej. `registro-de-activos`). */
  obtener<T>(ruta: string, filtro: Consulta) {
    return this.http.obtener<T>(`${PREFIJO}/${ruta}`, filtro);
  }

  /** Solo exportar (es reporte), con el mismo filtro que la pantalla. */
  intercambio(ruta: string) {
    return intercambioDe(this.http, `${PREFIJO}/${ruta}`);
  }
}

export const apiReportes = new ApiReportes(clienteHttp);
