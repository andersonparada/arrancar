import type { CausaDeAnulacion } from '../baja-de-documento.js';
import type { RegimenDeIva } from '../regimen-de-la-empresa.js';
import type { TipoDeDocumento, TipoDte } from '../tipos-de-documento.js';

/** La factura que corrige una nota (del libro o del sistema anterior), para el Excel. */
export interface FacturaQueCorrigeLaNota {
  serie: string | null;
  numero: string;
  fecha: string;
}

/**
 * Un documento del período tal como está guardado (sin signo, en centavos): los vigentes y los anulados por el emisor
 * (SAT o talonario), que el libro lleva en cero para no romper la numeración. Los anulados por error de captura o por no
 * ser de la empresa nunca existieron: no vienen.
 */
export interface DocumentoDelLibro {
  id: string;
  tipo: TipoDeDocumento;
  tipoDte: TipoDte | null;
  fechaEmision: string;
  serie: string | null;
  numero: string;
  nitDelReceptor: string;
  nombreDelReceptor: string;
  regimenIvaDeLaEmpresa: RegimenDeIva;
  estado: 'vigente' | 'anulado';
  causaDeAnulacion: CausaDeAnulacion | null;
  total: number;
  gravadoBienes: number;
  gravadoServicios: number;
  exento: number;
  exportacion: number;
  iva: number;
  otrosImpuestos: number;
  /** Solo en una nota. */
  documentoQueModifica: FacturaQueCorrigeLaNota | null;
}
