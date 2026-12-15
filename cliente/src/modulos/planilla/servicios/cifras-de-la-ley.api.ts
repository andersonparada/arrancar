import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Las cinco tablas de cifras de la ley; cada una es una ruta bajo `/planilla/parametros`. */
export type TablaDeCifra = 'parametros' | 'salarios-minimos' | 'circunscripciones' | 'suspension' | 'asuetos';

interface Documentada {
  id: string;
  /** `AAAA-MM-DD`. */
  vigenteDesde: string;
  version: number;
  fuente: string;
}

export interface ParametroLegal extends Documentada {
  clave: string;
  valor: string;
}

export interface SalarioMinimo extends Documentada {
  actividad: 'agricola' | 'no_agricola' | 'exportadora_maquila';
  circunscripcion: 1 | 2;
  diario: string;
  mensual: string;
}

export interface CircunscripcionDeDepartamento extends Documentada {
  departamentoCodigo: string;
  circunscripcion: 1 | 2;
}

export interface EscalonDeSuspension extends Documentada {
  antiguedadMinimaMeses: number;
  comparacion: 'mayor' | 'mayor_o_igual';
  mesesCubiertos: number;
  porcentaje: string;
}

/** Un asueto que una ley agregó o quitó; su `fecha` es su vigencia. */
export interface AsuetoLaboral {
  id: string;
  fecha: string;
  version: number;
  efecto: 'agrega' | 'quita';
  nombre: string;
  medioDia: boolean;
  aplicaA: 'todos' | 'madres';
  fuente: string;
}

export interface FilasDeCifras {
  parametros: ParametroLegal;
  'salarios-minimos': SalarioMinimo;
  circunscripciones: CircunscripcionDeDepartamento;
  suspension: EscalonDeSuspension;
  asuetos: AsuetoLaboral;
}

/** Lo que soporte envía para agregar una cifra: la versión la asigna el servidor. */
export type CuerpoDeCifra = Record<string, unknown>;

const SUFIJO: Record<TablaDeCifra, string> = {
  parametros: '',
  'salarios-minimos': '/salarios-minimos',
  circunscripciones: '/circunscripciones',
  suspension: '/suspension',
  asuetos: '/asuetos',
};
const rutaDe = (tabla: TablaDeCifra): string => `/planilla/parametros${SUFIJO[tabla]}`;

/** Soporte → Parámetros legales: leer sin empresa (`/plataforma/…`) y agregar cifras de la instalación. */
export class ApiCifrasDeLaLey {
  constructor(private readonly http: ClienteHttp) {}

  /** Lo que rige en `fecha`, o todo el historial sin fecha (los asuetos siempre dan el historial). */
  listar<T extends TablaDeCifra>(tabla: T, fecha?: string) {
    return this.http.obtener<FilasDeCifras[T][]>(`/plataforma${rutaDe(tabla)}`, { fecha });
  }

  agregar<T extends TablaDeCifra>(tabla: T, cuerpo: CuerpoDeCifra) {
    return this.http.crear<FilasDeCifras[T]>(rutaDe(tabla), cuerpo);
  }
}

export const apiCifrasDeLaLey = new ApiCifrasDeLaLey(clienteHttp);
