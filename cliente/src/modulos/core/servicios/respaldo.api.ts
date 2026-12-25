import { clienteHttp, type ClienteHttp } from './cliente-http';

export interface ProblemaDeRespaldo {
  copia: 'local' | 'externa';
  problema: 'nunca' | 'atrasado' | 'fallo' | 'sin_configurar' | 'fecha_futura';
  motivo: string | null;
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
  ultimoExterno: string | null;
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
