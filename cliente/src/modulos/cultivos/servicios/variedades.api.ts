import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Variedad de un cultivo tal como la manda el servidor. */
export interface Variedad {
  id: string;
  cultivoId: string;
  nombre: string;
  activo: boolean;
}

export type DatosVariedad = Pick<Variedad, 'nombre' | 'activo'>;

const rutaDe = (cultivoId: string) => `/cultivos/cultivos/${cultivoId}/variedades`;

export class ApiVariedades {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel las variedades de todos los cultivos. */
  get intercambio() {
    return intercambioDe(this.http, '/cultivos/variedades');
  }

  listar(cultivoId: string) {
    return this.http.obtener<Variedad[]>(rutaDe(cultivoId));
  }

  crear(cultivoId: string, datos: DatosVariedad) {
    return this.http.crear<Variedad>(rutaDe(cultivoId), datos);
  }

  actualizar(cultivoId: string, id: string, datos: DatosVariedad) {
    return this.http.reemplazar<Variedad>(`${rutaDe(cultivoId)}/${id}`, datos);
  }

  /** Solo si nadie la usa; queda en la auditoría. */
  eliminar(cultivoId: string, id: string) {
    return this.http.eliminar(`${rutaDe(cultivoId)}/${id}`);
  }
}

export const apiVariedades = new ApiVariedades(clienteHttp);
