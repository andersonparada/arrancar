import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { DestinoDeDocumento } from './destinos-de-documento.js';

export interface DatosDeDisputaAbierta {
  disputaId: string;
  documentoId: string;
  empresaId: string;
  destino: DestinoDeDocumento;
  /** `AAAA-MM-DD` en la zona de Guatemala. */
  fecha: string;
  /** El IVA acreditable del documento, que no se toma mientras dure la disputa. */
  ivaEnReclamoCentavos: number;
}

/** Se abrió la disputa de una anulación del emisor. Se publica tras confirmar. */
export class DisputaAbierta extends EventoDominio<DatosDeDisputaAbierta> {
  readonly nombre = 'libro-de-compras.disputa_abierta';

  constructor(datos: DatosDeDisputaAbierta) {
    super(datos);
  }
}

export interface DatosDeDisputaCerrada {
  disputaId: string;
  documentoId: string;
  empresaId: string;
  destino: DestinoDeDocumento;
  fecha: string;
  resultado: 'retirada' | 'aclarada';
  documentoNuevoId: string | null;
}

/** La disputa se retiró o se aclaró. Se publica tras confirmar. */
export class DisputaCerrada extends EventoDominio<DatosDeDisputaCerrada> {
  readonly nombre = 'libro-de-compras.disputa_cerrada';

  constructor(datos: DatosDeDisputaCerrada) {
    super(datos);
  }
}
