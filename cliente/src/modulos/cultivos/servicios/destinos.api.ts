import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Destino tal como lo manda el servidor. */
export interface Destino {
  id: string;
  nombre: string;
  activo: boolean;
}

export type DatosDestino = Omit<Destino, 'id'>;

const RUTA = '/cultivos/destinos';

export class ApiDestinos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Destino[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Destino>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDestino) {
    return this.http.crear<Destino>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDestino) {
    return this.http.reemplazar<Destino>(`${RUTA}/${id}`, datos);
  }

  /** Solo si nadie lo usa; queda en la auditoría. */
  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiDestinos = new ApiDestinos(clienteHttp);
