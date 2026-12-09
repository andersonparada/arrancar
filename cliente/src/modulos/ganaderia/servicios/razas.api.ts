import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { Especie } from '../composables/especies';

/** Raza tal como lo manda el servidor. */
export interface Raza {
  id: string;
  nombre: string;
  especie: Especie;
  activo: boolean;
}

export type DatosRaza = Omit<Raza, 'id'>;

const RUTA = '/ganaderia/razas';

export class ApiRazas {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Raza[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Raza>(`${RUTA}/${id}`);
  }

  crear(datos: DatosRaza) {
    return this.http.crear<Raza>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosRaza) {
    return this.http.reemplazar<Raza>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiRazas = new ApiRazas(clienteHttp);
