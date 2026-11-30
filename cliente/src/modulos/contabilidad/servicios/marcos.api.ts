import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { EdicionNiif, MarcoContable } from './estados.api';

/** El marco que rige desde un ejercicio y la leyenda que llevan los estados. */
export interface MarcoDelEjercicio {
  desdeEjercicio: number;
  marco: MarcoContable;
  edicion: EdicionNiif | null;
  rotulo: string;
}

export interface MarcosDeLaEmpresa {
  marcos: MarcoDelEjercicio[];
  /** El marco que rige sin fila (variable de instalación). */
  marcoPorOmision: MarcoContable;
}

export interface SolicitudDeMarco {
  marco: MarcoContable;
  edicion?: EdicionNiif;
}

export class ApiMarcos {
  constructor(private readonly http: ClienteHttp) {}

  listar() {
    return this.http.obtener<MarcosDeLaEmpresa>('/contabilidad/marcos');
  }

  /** Fija el marco desde un ejercicio; el servidor revisa que no haya partidas contabilizadas desde entonces. */
  cambiar(ejercicio: number, solicitud: SolicitudDeMarco) {
    return this.http.reemplazar<MarcoDelEjercicio>(`/contabilidad/marcos/${ejercicio}`, solicitud);
  }
}

export const apiMarcos = new ApiMarcos(clienteHttp);
