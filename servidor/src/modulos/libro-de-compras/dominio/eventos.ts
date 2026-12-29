import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  DatosDeBajaDeDocumentoDeCompra,
  DatosDeDocumentoAnulado,
  DatosDeDocumentoRegistrado,
  DatosDeReciboRespaldado,
} from '../../core/contratos/libro-de-compras.contratos.js';
import type { DatosDeCambioDeMarca } from '../../core/contratos/libro-de-compras-inventario.contratos.js';

export type { DatosDeBajaDeDocumentoDeCompra, DatosDeDocumentoAnulado, DatosDeDocumentoRegistrado };

/** Un documento quedó registrado en el libro (lo contabiliza Contabilidad en la misma transacción). Versión 3. */
export class DocumentoRegistrado extends EventoDominio<DatosDeDocumentoRegistrado> {
  readonly nombre = 'libro-de-compras.documento_registrado';
  override readonly version = 3;

  constructor(datos: DatosDeDocumentoRegistrado) {
    super(datos);
  }
}

/** La factura de un recibo sacó el IVA de su costo (Contabilidad lo asienta en la misma transacción). */
export class ReciboRespaldado extends EventoDominio<DatosDeReciboRespaldado> {
  readonly nombre = 'libro-de-compras.recibo_respaldado';

  constructor(datos: DatosDeReciboRespaldado) {
    super(datos);
  }
}

/** El costo de una línea entró o salió del puente de compras de inventario. */
export class MarcaDeInventarioCambiada extends EventoDominio<DatosDeCambioDeMarca> {
  readonly nombre = 'libro-de-compras.marca_de_inventario_cambiada';

  constructor(datos: DatosDeCambioDeMarca) {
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
