import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Tipo de labor tal como lo manda el servidor. */
export interface TipoDeLabor {
  id: string;
  nombre: string;
  rubroId: string;
  aplicaInsumos: boolean;
  esCosecha: boolean;
  esTransformacion: boolean;
  activo: boolean;
  rubroNombre: string | null;
}

export type DatosTipoDeLabor = Omit<TipoDeLabor, 'id' | 'rubroNombre'>;

const RUTA = '/cultivos/tipos-de-labor';

export class ApiTiposDeLabor {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<TipoDeLabor[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<TipoDeLabor>(`${RUTA}/${id}`);
  }

  crear(datos: DatosTipoDeLabor) {
    return this.http.crear<TipoDeLabor>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosTipoDeLabor) {
    return this.http.reemplazar<TipoDeLabor>(`${RUTA}/${id}`, datos);
  }

  /** Solo si nadie lo usa; queda en la auditoría. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiTiposDeLabor = new ApiTiposDeLabor(clienteHttp);
