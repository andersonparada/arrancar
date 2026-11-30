import type { DestinoDeDocumento } from './libro-de-compras.contratos.js';

/** Se abrió la disputa de una anulación del emisor (`fecha` `AAAA-MM-DD`; el IVA que no se toma, en centavos). */
export interface DatosDeDisputaAbierta {
  disputaId: string;
  documentoId: string;
  empresaId: string;
  destino: DestinoDeDocumento;
  fecha: string;
  ivaEnReclamoCentavos: number;
}

/** La disputa se retiró o se aclaró (con el documento nuevo). */
export interface DatosDeDisputaCerrada {
  disputaId: string;
  documentoId: string;
  empresaId: string;
  destino: DestinoDeDocumento;
  fecha: string;
  resultado: 'retirada' | 'aclarada';
  documentoNuevoId: string | null;
}
