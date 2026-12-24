import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeInscripcion = 'inscrita' | 'en_tramite' | 'no_inscrita';
export type ActividadDeSalarioMinimo = 'agricola' | 'no_agricola' | 'exportadora_maquila';

/** Lo que se escribe de los datos patronales. */
export interface DatosPatronales {
  estadoDeInscripcion: EstadoDeInscripcion;
  fechaDeTramite: string | null;
  numeroPatronal: string | null;
  fechaDeInscripcion: string | null;
  aplicaIrtra: boolean;
  motivoSinIrtra: string | null;
  aplicaIntecap: boolean;
  motivoSinIntecap: string | null;
  actividadPredeterminada: ActividadDeSalarioMinimo;
  libroDeSalariosAutorizacion: string | null;
}

/** Algo que el usuario debe saber de su empresa sin que le impida trabajar. */
export interface AvisoDeEmpresa {
  codigo: string;
  mensaje: string;
}

/** Los datos patronales de la empresa; `registrados` es falso mientras no se guarden por primera vez. */
export interface DatosPatronalesDeLaEmpresa extends DatosPatronales {
  registrados: boolean;
  avisos: AvisoDeEmpresa[];
}

const RUTA = '/planilla/datos-patronales';

export class ApiDatosPatronales {
  constructor(private readonly http: ClienteHttp) {}

  obtener() {
    return this.http.obtener<DatosPatronalesDeLaEmpresa>(RUTA);
  }

  guardar(datos: DatosPatronales) {
    return this.http.reemplazar<DatosPatronalesDeLaEmpresa>(RUTA, datos);
  }
}

export const apiDatosPatronales = new ApiDatosPatronales(clienteHttp);
