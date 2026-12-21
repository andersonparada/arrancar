import { clienteHttp, type ClienteHttp } from './cliente-http';

/** Un paso de la guía según el servidor: hecho, no hecho o `null` si no se pudo calcular. */
export interface PasoDelServidor {
  clave: string;
  hecho: boolean | null;
}

export interface AvanceDePuestaEnMarcha {
  pasos: PasoDelServidor[];
}

/** El avance de la guía «Primeros pasos»: solo trae los pasos que el usuario puede ver. */
export class ApiPuestaEnMarcha {
  constructor(private readonly http: ClienteHttp) {}

  avance() {
    return this.http.obtener<AvanceDePuestaEnMarcha>('/puesta-en-marcha');
  }
}

export const apiPuestaEnMarcha = new ApiPuestaEnMarcha(clienteHttp);
