import { clienteHttp, type ClienteHttp } from './cliente-http';

export interface ProblemaDeRespaldo {
  copia: 'local' | 'externa' | 'nube';
  problema: 'nunca' | 'atrasado' | 'fallo' | 'sin_configurar' | 'fecha_futura';
  motivo: string | null;
  /** Solo en `atrasado`: el plazo que se pasó. */
  horas?: number;
}

interface EstadoGeneralDelRespaldo {
  /** Falso en desarrollo y en la demo: no hay respaldo que mirar. */
  vigilado: boolean;
  alDia: boolean;
}

export interface RespaldoParaLaEmpresa extends EstadoGeneralDelRespaldo {
  /** Falso si lo único que falta lo resuelve soporte, aunque no esté al día. */
  avisar: boolean;
}

export interface RespaldoParaSoporte extends EstadoGeneralDelRespaldo {
  legible: boolean;
  ultimoLocal: string | null;
  /** Ausente si la carpeta externa no se vigila porque la copia sale por la nube. */
  ultimoExterno?: string | null;
  /** Ausente si esta instalación no sube a la nube. */
  ultimoNube?: string | null;
  problemas: ProblemaDeRespaldo[];
}

export class ApiRespaldo {
  constructor(private readonly http: ClienteHttp) {}

  paraSoporte() {
    return this.http.obtener<RespaldoParaSoporte>('/plataforma/respaldo');
  }

  paraLaEmpresa() {
    return this.http.obtener<RespaldoParaLaEmpresa>('/respaldo');
  }
}

export const apiRespaldo = new ApiRespaldo(clienteHttp);
