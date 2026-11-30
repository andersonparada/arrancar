import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Autorización del libro tal como lo manda el servidor. */
export interface AutorizacionDelLibro {
  id: string;
  numeroDeAutorizacion: string;
  fechaDeAutorizacion: string;
  folioDesde: number;
  folioHasta: number;
}

export type DatosAutorizacionDelLibro = Omit<AutorizacionDelLibro, 'id'>;

const RUTA = '/inventarios/autorizaciones-del-libro';

export class ApiAutorizacionesDelLibro {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<AutorizacionDelLibro[]>(RUTA);
  }

  obtener(id: string) {
    return this.http.obtener<AutorizacionDelLibro>(`${RUTA}/${id}`);
  }

  crear(datos: DatosAutorizacionDelLibro) {
    return this.http.crear<AutorizacionDelLibro>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosAutorizacionDelLibro) {
    return this.http.reemplazar<AutorizacionDelLibro>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }
}

export const apiAutorizacionesDelLibro = new ApiAutorizacionesDelLibro(clienteHttp);
