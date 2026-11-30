import { clienteHttp, type ClienteHttp } from './cliente-http';
import type { TipoVigenteDeLaOperacion } from '../utilidades/tipo-de-la-operacion';
import type { CargaIniciada, ConvencionDelBanguat, ResultadoDeConsulta } from './monedas.api';

/** Un tipo de cambio de la serie de un día (la versión vigente). Los decimales viajan como texto. */
export interface TipoDeLaSerie {
  id: string;
  moneda: string;
  fecha: string;
  referencia: string;
  compra: string | null;
  venta: string | null;
  /** Con que se calculó una fila del Banguat; nula en las manuales. */
  convencion: ConvencionDelBanguat | null;
  /** La referencia del dólar del Banguat usado para pasar un cruce a quetzales; nula en el dólar y en las manuales. */
  dolarUsado: string | null;
  origen: 'banguat' | 'manual';
  registradoEn: string;
}

/** Una versión de un día, con el motivo y quién la registró (solo soporte las ve). */
export interface VersionDeTipo extends TipoDeLaSerie {
  motivo: string | null;
  registradoPor: string | null;
}

export type VueltaDeCarga = 'madrugada' | 'manana' | 'noche' | 'arranque' | 'relleno' | 'manual' | 'lista' | 'muestra';

export interface ConsultaDeLaCarga {
  id: string;
  iniciadaEn: string;
  terminadaEn: string;
  operacion: string;
  vuelta: VueltaDeCarga;
  moneda: string | null;
  codigoBanguat: number | null;
  desde: string | null;
  hasta: string | null;
  resultado: ResultadoDeConsulta;
  filasNuevas: number;
  filasRechazadas: number;
  detalle: string | null;
  /** La pidió una persona y no el temporizador. */
  aPedido: boolean;
}

/** El estado de la serie de una moneda con código del Banguat. */
export interface EstadoDeLaSerie {
  moneda: string;
  nombre: string;
  codigoBanguat: number;
  activa: boolean;
  ultimaFecha: string | null;
  diasDeAtraso: number | null;
  atrasada: boolean;
}

export interface EstadoDeLaCarga {
  hoy: string;
  /** Una carga o la actualización de la lista corre ahora mismo. */
  enCurso: boolean;
  series: EstadoDeLaSerie[];
  consultas: ConsultaDeLaCarga[];
}

/** Lo que dejó «Cargar ahora» por moneda. */
export interface ResumenDeCarga {
  moneda: string;
  resultado: ResultadoDeConsulta;
  filasNuevas: number;
  filasRechazadas: number;
  desde: string;
  hasta: string;
}

export interface TipoManual {
  moneda: string;
  fecha: string;
  referencia: string;
  compra: string | null;
  venta: string | null;
  motivo: string;
}

/** Tipos de cambio: la serie, sus versiones, la carga del Banguat y su bitácora. */
export class ApiTiposDeCambio {
  constructor(private readonly http: ClienteHttp) {}

  serie(moneda: string, desde: string, hasta: string) {
    return this.http.obtener<TipoDeLaSerie[]>('/tipos-de-cambio', { moneda, desde, hasta });
  }

  /** El tipo que rige en una fecha; no falla si no hay: `utilizable` lo dice. */
  vigente(moneda: string, fecha: string) {
    return this.http.obtener<TipoVigenteDeLaOperacion>('/tipos-de-cambio/vigente', { moneda, fecha });
  }

  versiones(moneda: string, fecha: string) {
    return this.http.obtener<VersionDeTipo[]>(`/tipos-de-cambio/${moneda}/${fecha}/versiones`);
  }

  registrar(datos: TipoManual) {
    return this.http.crear<VersionDeTipo>('/tipos-de-cambio', datos);
  }

  estadoDeLaCarga(limite = 50, moneda?: string) {
    return this.http.obtener<EstadoDeLaCarga>('/tipos-de-cambio/consultas', { limite, moneda });
  }

  cargarAhora(desde?: string, hasta?: string) {
    return this.http.crear<CargaIniciada>('/tipos-de-cambio/cargar', { desde, hasta });
  }
}

export const apiTiposDeCambio = new ApiTiposDeCambio(clienteHttp);
