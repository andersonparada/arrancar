import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { TipoDeArchivo } from './factura-electronica.api';

export type ClaseDeNota = 'debito' | 'rebaja';
export type TipoDeNota = 'NDEB' | 'NCRE' | 'NABN';

export interface NotaDeVenta {
  id: string;
  clase: ClaseDeNota;
  tipoDte: TipoDeNota;
  monto: string;
  motivo: string;
  interes: boolean;
  estado: 'en_tramite' | 'hecha' | 'rechazada';
  /** La SAT la rechazó después de certificada. */
  rechazadaPorLaSat?: boolean;
  rechazo: string | null;
  documento: string | null;
  tienePdf: boolean;
  tieneXml: boolean;
  /** Rechazada que todavía pide repetirse o decir que no. */
  descartable?: boolean;
}

/** Las notas de una venta certificada y lo que el servidor deja pedir. */
export interface NotasDeLaVenta {
  puedeCrear: boolean;
  razonParaNo: string | null;
  tipoDeRebaja: TipoDeNota;
  conceptos: { id: string; nombre: string }[];
  conceptoSugeridoId: string | null;
  /** Vacías si la factura tiene un solo tratamiento del IVA. */
  lineasPorElegir: { id: string; nombre: string }[];
  /** El interés por mora que se puede cobrar con nota de débito. */
  interesPendiente: string | null;
  notas: NotaDeVenta[];
}

export interface NotaPedida {
  clase: ClaseDeNota;
  conceptoDeIngresoId: string;
  monto: string;
  motivo: string;
  interes: boolean;
  lineaId: string | null;
  /** Una por cada vez que se abre la ventana: repetir el envío no pide otra nota. */
  claveDeIdempotencia: string;
  /** La de la segunda persona, cuando la rebaja la pide. */
  autorizacionId?: string;
}

export interface RevisionDeNota {
  tipoDte: TipoDeNota;
  total: string;
  iva: string;
  avisos: string[];
  pideSegundaPersona?: boolean;
}

const rutaDe = (ventaId: string) => `/cuentas-por-cobrar/ventas/${ventaId}/notas`;

export class ApiNotasDeVenta {
  constructor(private readonly http: ClienteHttp) {}

  deLaVenta(ventaId: string) {
    return this.http.obtener<NotasDeLaVenta>(rutaDe(ventaId));
  }

  /** Lo que pasaría, sin pedir nada. */
  revisar(ventaId: string, nota: NotaPedida) {
    return this.http.crear<RevisionDeNota>(`${rutaDe(ventaId)}/revisar`, nota);
  }

  pedir(ventaId: string, nota: NotaPedida) {
    return this.http.crear<{ id: string; avisos: string[]; repetida: boolean }>(rutaDe(ventaId), nota);
  }

  /** «No la voy a repetir». */
  descartar(ventaId: string, notaId: string, motivo: string) {
    return this.http.crear<void>(`${rutaDe(ventaId)}/${notaId}/descartar`, { motivo });
  }

  descargar(ventaId: string, notaId: string, tipo: TipoDeArchivo) {
    return this.http.descargar(`${rutaDe(ventaId)}/${notaId}/${tipo}`);
  }
}

export const apiNotasDeVenta = new ApiNotasDeVenta(clienteHttp);
