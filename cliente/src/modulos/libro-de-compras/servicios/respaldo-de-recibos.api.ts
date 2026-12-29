import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { TipoDeDocumento } from './documentos.api';
import type { DatosFiscalesContestados } from './registro-de-documentos.api';

/** Otro documento al que apunta la ficha: la factura de un recibo o un recibo de una factura. */
export interface DocumentoEnlazado {
  id: string;
  etiqueta: string;
}

/** Lo que la lista dice del enlace entre un recibo y su factura. */
export interface RespaldoEnLista {
  /** En un recibo, su factura vigente (`A-123`). */
  factura?: string | null;
  /** Es la factura que llegó después de un recibo. */
  respaldaUnRecibo?: boolean;
}

export interface RespaldoEnFicha {
  facturaDelRecibo?: DocumentoEnlazado | null;
  /** En una factura, los recibos que respalda. */
  recibosRespaldados?: DocumentoEnlazado[];
  /** Lo dice el servidor: es un recibo al que se le puede anotar su factura. */
  puedeAnotarFactura?: boolean;
}

/** Los datos de la factura que llegó después; las líneas, el proveedor y la deuda son los del recibo. */
export interface FacturaDeReciboSolicitada {
  tipo: TipoDeDocumento;
  tipoDte: string;
  nitEmisor: string;
  serie: string | null;
  numero: string;
  autorizacionFel: string;
  fechaEmision: string;
  /** `null`: hoy. */
  fechaRecepcion: string | null;
  /** `null`: el que propone el libro. */
  periodo: string | null;
  total: string;
  /** Los demás recibos del mismo proveedor que cubre la factura. */
  otrosRecibos: string[];
  datosFiscalesDelProveedor: DatosFiscalesContestados | null;
  confirmarCambioDeRegimen: boolean;
}

/** Cuánto baja cada cosa, en quetzales como texto. */
export interface RebajaDeCosto {
  total: string;
  enBodega: string;
  yaUsado: string;
  sinRecibir: string;
  gasto: string;
}

export interface FacturaDeReciboAnotada {
  documento: { periodo: string; muestraEnReportesSat: boolean };
  avisos: string[];
  rebaja: RebajaDeCosto;
}

export class ApiRespaldoDeRecibos {
  constructor(private readonly http: ClienteHttp) {}

  /** Con `ensayo` el servidor hace todo y lo deshace: dice lo que pasará sin guardar nada. */
  anotar(reciboId: string, factura: FacturaDeReciboSolicitada, ensayo: boolean) {
    return this.http.crear<FacturaDeReciboAnotada>(
      `/libro-de-compras/documentos/${reciboId}/factura?ensayo=${ensayo}`,
      factura,
    );
  }
}

export const apiRespaldoDeRecibos = new ApiRespaldoDeRecibos(clienteHttp);
