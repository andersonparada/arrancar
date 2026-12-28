import { clienteHttp, type ClienteHttp } from './cliente-http';

export type AvisoDelServidor =
  | { tipo: 'disco'; urgente: boolean; porcentaje: number; gigasLibres: number }
  | { tipo: 'certificado'; vence: string; dias: number }
  | { tipo: 'certificado_ilegible' }
  | { tipo: 'reloj'; minutos: number }
  /** Lo único que recibe una empresa del disco y del certificado. */
  | { tipo: 'atencion' };

export interface EstadoDelServidor {
  /** Falso en desarrollo y en la demo: no se avisa nada. */
  vigilado: boolean;
  version: string | null;
  avisos: AvisoDelServidor[];
}

/** Con la hora de este aparato, para que el servidor diga si las dos coinciden. */
const conLaHora = (ruta: string) => `${ruta}?hora=${encodeURIComponent(new Date().toISOString())}`;

export class ApiVigilancia {
  constructor(private readonly http: ClienteHttp) {}

  paraSoporte() {
    return this.http.obtener<EstadoDelServidor>(conLaHora('/plataforma/avisos-del-servidor'));
  }

  paraLaEmpresa() {
    return this.http.obtener<EstadoDelServidor>(conLaHora('/avisos-del-servidor'));
  }
}

export const apiVigilancia = new ApiVigilancia(clienteHttp);
