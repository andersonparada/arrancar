import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export interface CambioDeCierre {
  id: string;
  accion: 'cerrar' | 'reabrir';
  cerradoHasta: string;
  motivo: string | null;
  creadoEn: string;
}

/** Hasta qué fecha está cerrada Ganadería (nula si nunca se cerró) y el historial de cierres y reaperturas. */
export interface EstadoDelCierre {
  cerradoHasta: string | null;
  historial: CambioDeCierre[];
  /** Solo llega al consultar. */
  fechaDeInicio?: string | null;
}

const RUTA = '/ganaderia/cierre';

export class ApiCierre {
  constructor(private readonly http: ClienteHttp) {}

  consultar() {
    return this.http.obtener<EstadoDelCierre>(RUTA);
  }

  cerrar(fecha: string) {
    return this.http.crear<EstadoDelCierre>(`${RUTA}/cerrar`, { fecha });
  }

  reabrir(fecha: string, motivo: string) {
    return this.http.crear<EstadoDelCierre>(`${RUTA}/reabrir`, { fecha, motivo });
  }
}

export const apiCierre = new ApiCierre(clienteHttp);
