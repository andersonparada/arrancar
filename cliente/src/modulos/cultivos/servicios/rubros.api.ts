import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Rubro tal como lo manda el servidor. */
export interface Rubro {
  id: string;
  nombre: string;
  orden: number;
  activo: boolean;
}

export type DatosRubro = Omit<Rubro, 'id'>;

const RUTA = '/cultivos/rubros';

export class ApiRubros {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Rubro[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Rubro>(`${RUTA}/${id}`);
  }

  crear(datos: DatosRubro) {
    return this.http.crear<Rubro>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosRubro) {
    return this.http.reemplazar<Rubro>(`${RUTA}/${id}`, datos);
  }

  /** Solo si nadie lo usa; queda en la auditoría. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiRubros = new ApiRubros(clienteHttp);
