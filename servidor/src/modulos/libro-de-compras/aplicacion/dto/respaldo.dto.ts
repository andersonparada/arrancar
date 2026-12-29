import type { DatosFiscalesPedidos } from '../../dominio/datos-fiscales-del-documento.js';
import type { TipoDeDocumento, TipoDte } from '../../dominio/tipos-de-documento.js';
import type { DocumentoDto } from './documento.dto.js';

/** La factura que llegó después: solo sus datos; las líneas salen del recibo. */
export interface FacturaDeReciboSolicitada {
  tipo?: TipoDeDocumento | null;
  tipoDte?: TipoDte | null;
  nitEmisor: string | null;
  serie: string | null;
  numero: string;
  autorizacionFel: string | null;
  fechaEmision: string;
  /** `null`: hoy. */
  fechaRecepcion: string | null;
  /** `null`: el que propone el libro. */
  periodo: string | null;
  /** El total que dice la factura: la suma de sus recibos, con hasta un quetzal de redondeo. */
  total: string;
  /** Los demás recibos del mismo proveedor que cubre esta factura, además del de la ruta. */
  otrosRecibos: string[];
  ivaDeLaFel: string | null;
  observaciones: string | null;
  datosFiscalesDelProveedor: DatosFiscalesPedidos | null;
  confirmarCambioDeRegimen: boolean;
}

/** Cuánto baja cada cosa, en quetzales como texto. */
export interface RebajaDeCostoDto {
  /** El IVA que deja de ser costo. */
  total: string;
  enBodega: string;
  /** Lo que ya salió de bodega (aplicado, vendido, consumido). */
  yaUsado: string;
  /** Lo que aún no entra a bodega y entrará sin IVA. */
  sinRecibir: string;
  /** Lo que no es inventario: baja el gasto. */
  gasto: string;
}

export interface FacturaDeReciboDto {
  documento: DocumentoDto;
  avisos: string[];
  rebaja: RebajaDeCostoDto;
}
