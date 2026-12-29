import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface DatosDelEmisor {
  esDePractica: boolean;
  correoDeCopia: string | null;
}

export type ClaseDeResolucion = 'pago_directo_isr' | 'exencion_de_isr';

export interface Resolucion {
  id: string;
  clase: ClaseDeResolucion;
  numero: string;
  fecha: string;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

export type NuevaResolucion = Omit<Resolucion, 'id' | 'vigenteHasta'> & { vigenteHasta: string };

const EMISOR = '/facturacion-fel/emisor';
const RESOLUCIONES = '/facturacion-fel/resoluciones';

export class ApiEmisor {
  constructor(private readonly http: ClienteHttp) {}

  obtener() {
    return this.http.obtener<DatosDelEmisor>(EMISOR);
  }

  guardar(correoDeCopia: string) {
    return this.http.reemplazar<DatosDelEmisor>(EMISOR, { correoDeCopia });
  }

  marcarPractica(esDePractica: boolean) {
    return this.http.reemplazar<DatosDelEmisor>(`${EMISOR}/practica`, { esDePractica });
  }

  resoluciones() {
    return this.http.obtener<Resolucion[]>(RESOLUCIONES);
  }

  registrar(resolucion: NuevaResolucion) {
    return this.http.crear<Resolucion>(RESOLUCIONES, resolucion);
  }

  cerrar(id: string, vigenteHasta: string) {
    return this.http.crear<Resolucion>(`${RESOLUCIONES}/${id}/cerrar`, { vigenteHasta });
  }
}

export const apiEmisor = new ApiEmisor(clienteHttp);
