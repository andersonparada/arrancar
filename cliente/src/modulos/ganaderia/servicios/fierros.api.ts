import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';

/** Fierro tal como lo manda el servidor. */
export interface Fierro {
  id: string;
  nombre: string;
  numeroDeRegistro: string | null;
  fechaDeRegistro: string | null;
  registradoEn: string | null;
  titular: string | null;
  activo: boolean;
}

export type DatosFierro = Omit<Fierro, 'id'>;

const RUTA = '/ganaderia/fierros';

export class ApiFierros {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar() {
    return this.http.obtener<Fierro[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<Fierro>(`${RUTA}/${id}`);
  }

  crear(datos: DatosFierro) {
    return this.http.crear<Fierro>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosFierro) {
    return this.http.reemplazar<Fierro>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiFierros = new ApiFierros(clienteHttp);
