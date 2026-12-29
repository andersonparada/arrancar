import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { CifraDeCierre, Hallazgo } from './periodos.api';

/** Algo que impide cerrar el año. */
export interface Faltante {
  codigo: string;
  mensaje: string;
  detalles?: { periodos?: string[]; problemas?: string[]; ejercicio?: number; cantidad?: number };
}

export interface LineaDeVistaPrevia {
  cuentaId: string;
  codigo: string;
  nombre: string;
  debe: string;
  haber: string;
}

export interface PartidaDeVistaPrevia {
  tipo: 'cierre' | 'traslado';
  fecha: string;
  glosa: string;
  total: string;
  lineas: LineaDeVistaPrevia[];
}

export type DestinoDelResultado = 'capital' | 'resultados_acumulados';

export interface RevisionDelAnio {
  ejercicio: number;
  faltantes: Faltante[];
  hallazgos: Hallazgo[];
  cifras: CifraDeCierre[];
  partidas: PartidaDeVistaPrevia[];
  destino: DestinoDelResultado | null;
  tipoDePersona: 'individual' | 'juridica' | null;
  /** Solo si va a Capital: lo retirado y cuánto sube (o baja, con signo) el capital. */
  enCapital: { retiros: string; cambio: string } | null;
  huella: string;
  exigeMotivo: boolean;
  puedeCerrar: boolean;
}

export interface CierreDelAnio {
  ejercicio: number;
  cerrado: boolean;
  definitivo: boolean;
  cerradoEn: string | null;
  partidaDeCierreId: string | null;
  partidaDeTrasladoId: string | null;
  destino: DestinoDelResultado | null;
  /** Nulo sin el permiso de ver reportes. */
  resultado: string | null;
}

export interface ReversaDelAnio {
  partidaId: string;
  numero: number | null;
  fecha: string;
  /** Nula sin el permiso de ver partidas. */
  glosa: string | null;
  total: string | null;
}

const rutaDe = (ejercicio: number) => `/contabilidad/ejercicios/${ejercicio}`;

/** El cierre del año: cómo está, revisarlo, cerrarlo y reabrirlo. */
export class ApiEjercicios {
  constructor(private readonly http: ClienteHttp) {}

  cierre(ejercicio: number) {
    return this.http.obtener<CierreDelAnio>(`${rutaDe(ejercicio)}/cierre`);
  }

  /** Reprocesa los hechos pendientes y arma lo que falta, las cifras y las partidas; la huella vuelve al cerrar. */
  revisar(ejercicio: number) {
    return this.http.crear<RevisionDelAnio>(`${rutaDe(ejercicio)}/cierre/revision`, {});
  }

  cerrar(ejercicio: number, cuerpo: { huella: string; motivo?: string }) {
    return this.http.crear<unknown>(`${rutaDe(ejercicio)}/cerrar`, cuerpo);
  }

  reabrir(ejercicio: number, motivo: string) {
    return this.http.crear<{ reversasEnAjustes: ReversaDelAnio[] }>(`${rutaDe(ejercicio)}/reabrir`, { motivo });
  }
}

export const apiEjercicios = new ApiEjercicios(clienteHttp);
