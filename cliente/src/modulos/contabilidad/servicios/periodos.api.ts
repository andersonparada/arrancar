import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Faltante } from './ejercicios.api';

export type EstadoDePeriodo = 'abierto' | 'cerrado' | 'definitivo';

/** Un mes del ejercicio (1 a 12) o el período de cierre (13). */
export interface ClaveDePeriodo {
  ejercicio: number;
  mes: number;
}

export interface Periodo extends ClaveDePeriodo {
  /** `AAAA-MM-DD`. */
  desde: string;
  hasta: string;
  estado: EstadoDePeriodo;
  vecesReabierto: number;
  definitivoPor: 'impresion' | 'cierre_de_ejercicio' | null;
  cerradoEn: string | null;
  cerradoPor: string | null;
  motivoDeCierre: string | null;
}

export interface EstadoDeLosPeriodos {
  siguienteMes: ClaveDePeriodo | null;
  /** Un mes que quedó abierto aunque ya se cerró uno posterior (diciembre, con enero cerrado). */
  mesPendienteAnterior: ClaveDePeriodo | null;
  /** El único que se puede reabrir. */
  ultimoCerrado: ClaveDePeriodo | null;
  /** El año terminado más antiguo sin cerrar. */
  ejercicioPorCerrar: number | null;
  /** El año cuyo cierre se puede reabrir ahora. */
  ejercicioReabrible: number | null;
  periodos: Periodo[];
}

/** `pide_motivo` exige motivo para cerrar; `aviso` solo informa. */
export interface Hallazgo {
  codigo: string;
  nivel: 'pide_motivo' | 'aviso';
  mensaje: string;
  /** El motivo que el servidor sugiere para cerrar; se puede cambiar. */
  motivoPropuesto?: string;
}

export interface CifraDeCierre {
  clave: string;
  etiqueta: string;
  valor: string;
}

export interface ResultadoDeReproceso {
  revisados: number;
  contabilizados: number;
  sinPartida: number;
  anterioresAlInicio: number;
  conError: number;
  /** Solo al revisar un mes: con error pero de meses posteriores. */
  conErrorPosteriores?: number;
}

export interface RevisionDelCierre extends ClaveDePeriodo {
  /** Lo que impide cerrar aunque se escriba un motivo. */
  faltantes: Faltante[];
  hallazgos: Hallazgo[];
  cifras: CifraDeCierre[];
  exigeMotivo: boolean;
  huella: string;
  reproceso: ResultadoDeReproceso;
}

export interface CierreRealizado {
  periodo: Periodo;
  partidasNumeradas: number;
  cuentasConSaldos: number;
}

export interface RegeneracionRealizada extends ClaveDePeriodo {
  anuladas: number;
  reproceso: ResultadoDeReproceso;
}

const rutaDe = ({ ejercicio, mes }: ClaveDePeriodo) => `/contabilidad/periodos/${ejercicio}/${mes}`;

/** El cierre mensual: períodos, revisión, cierre, reapertura y regeneración. */
export class ApiPeriodos {
  constructor(private readonly http: ClienteHttp) {}

  estado() {
    return this.http.obtener<EstadoDeLosPeriodos>('/contabilidad/periodos');
  }

  /** Reprocesa los hechos pendientes y arma la lista de control; la huella viaja de vuelta al cerrar. */
  revisar(clave: ClaveDePeriodo) {
    return this.http.crear<RevisionDelCierre>(`${rutaDe(clave)}/revision`, {});
  }

  cerrar(clave: ClaveDePeriodo, cuerpo: { huella: string; motivo?: string }) {
    return this.http.crear<CierreRealizado>(`${rutaDe(clave)}/cerrar`, cuerpo);
  }

  reabrir(clave: ClaveDePeriodo, motivo: string) {
    return this.http.crear<Periodo>(`${rutaDe(clave)}/reabrir`, { motivo });
  }

  /** Los períodos que existen y su estado (para quien solo los consulta, como la impresión de libros). */
  listar() {
    return this.estado();
  }

  regenerar(clave: ClaveDePeriodo) {
    return this.http.crear<RegeneracionRealizada>(`${rutaDe(clave)}/regenerar`);
  }
}

export const apiPeriodos = new ApiPeriodos(clienteHttp);
