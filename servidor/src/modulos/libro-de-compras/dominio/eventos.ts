import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  DatosDeBajaDeDocumentoDeCompra,
  DatosDeDocumentoAnulado,
  DatosDeDocumentoRegistrado,
} from '../../core/contratos/libro-de-compras.contratos.js';

export type { DatosDeBajaDeDocumentoDeCompra, DatosDeDocumentoAnulado, DatosDeDocumentoRegistrado };

/** Un documento quedó registrado en el libro (lo contabiliza Contabilidad en la misma transacción). Versión 2. */
export class DocumentoRegistrado extends EventoDominio<DatosDeDocumentoRegistrado> {
  readonly nombre = 'libro-de-compras.documento_registrado';
  override readonly version = 2;

  constructor(datos: DatosDeDocumentoRegistrado) {
    super(datos);
  }
}

/** Un documento quedó anulado (sigue en el libro como rastro, sin su número). Versión 2: con fecha y causa. */
export class DocumentoAnulado extends EventoDominio<DatosDeDocumentoAnulado> {
  readonly nombre = 'libro-de-compras.documento_anulado';
  override readonly version = 2;

  constructor(datos: DatosDeDocumentoAnulado) {
    super(datos);
  }
}

/** Un documento se eliminó del libro, con la fecha en que se eliminó. */
export class DocumentoEliminado extends EventoDominio<DatosDeBajaDeDocumentoDeCompra> {
  readonly nombre = 'libro-de-compras.documento_eliminado';
  override readonly version = 2;

  constructor(datos: DatosDeBajaDeDocumentoDeCompra) {
    super(datos);
  }
}

export interface DatosDeCambioDePeriodo {
  empresaId: string;
  /** Primer día del mes. */
  periodo: string;
}

export type DatosDeDeclaracion = DatosDeCambioDePeriodo & { rectificacion: boolean };

/** Un período se declaró o se rectificó (lo escuchará Contabilidad, cuando exista). Se publica dentro de la transacción. */
export class PeriodoDeclaradoEnElLibro extends EventoDominio<DatosDeDeclaracion> {
  readonly nombre = 'libro-de-compras.periodo_declarado';

  constructor(datos: DatosDeDeclaracion) {
    super(datos);
  }
}

/** Un período declarado se reabrió. Se publica dentro de la transacción. */
export class PeriodoReabierto extends EventoDominio<DatosDeCambioDePeriodo> {
  readonly nombre = 'libro-de-compras.periodo_reabierto';

  constructor(datos: DatosDeCambioDePeriodo) {
    super(datos);
  }
}
