import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/inventarios.contratos.js';

type DatosDeSoporteCompletado = EventosDominio['inventarios.soporte_de_faltante_completado'];

export type DatosDeEntradaRegistrada = EventosDominio['inventarios.entrada_registrada'];
export type DatosDeSalidaRegistrada = EventosDominio['inventarios.salida_registrada'];
export type DatosDeDevolucionAProveedor = EventosDominio['inventarios.devolucion_a_proveedor'];
export type DatosDeCostoAjustado = EventosDominio['inventarios.costo_ajustado'];
export type DatosDeSalidaEspecial = EventosDominio['inventarios.salida_especial'];
export type DatosDeAjusteAprobado = EventosDominio['inventarios.ajuste_aprobado'];
export type DatosDeTrasladoRegistrado = EventosDominio['inventarios.traslado_registrado'];
export type DatosDeDocumentoAnulado = EventosDominio['inventarios.documento_anulado'];
export type DatosDeCostoRecalculado = EventosDominio['inventarios.costo_recalculado'];
export type DatosDeMetodoCambiado = EventosDominio['inventarios.metodo_cambiado'];
export type DatosDeMes = EventosDominio['inventarios.mes_cerrado'];
export type DatosDeDeterioro = EventosDominio['inventarios.deterioro_registrado'];
export type DatosDeDeterioroAnulado = EventosDominio['inventarios.deterioro_anulado'];

/** Entró mercadería por una recepción o una entrada manual. Se publica tras confirmar. */
export class EntradaRegistrada extends EventoDominio<DatosDeEntradaRegistrada> {
  readonly nombre = 'inventarios.entrada_registrada';
  override readonly version = 2;

  constructor(datos: DatosDeEntradaRegistrada) {
    super(datos);
  }
}

/** Salió mercadería por consumo. Se publica tras confirmar. */
export class SalidaRegistrada extends EventoDominio<DatosDeSalidaRegistrada> {
  readonly nombre = 'inventarios.salida_registrada';
  override readonly version = 2;

  constructor(datos: DatosDeSalidaRegistrada) {
    super(datos);
  }
}

/** Salió mercadería por retiro del dueño, donación o muestra. Se publica tras confirmar. */
export class SalidaEspecialRegistrada extends EventoDominio<DatosDeSalidaEspecial> {
  readonly nombre = 'inventarios.salida_especial';
  override readonly version = 2;

  constructor(datos: DatosDeSalidaEspecial) {
    super(datos);
  }
}

/** Se aprobó un ajuste de faltantes y sobrantes. Se publica tras confirmar. */
export class AjusteAprobado extends EventoDominio<DatosDeAjusteAprobado> {
  readonly nombre = 'inventarios.ajuste_aprobado';
  override readonly version = 2;

  constructor(datos: DatosDeAjusteAprobado) {
    super(datos);
  }
}

/** Se devolvió mercadería a un proveedor. Se publica tras confirmar. */
export class DevolucionAProveedorRegistrada extends EventoDominio<DatosDeDevolucionAProveedor> {
  readonly nombre = 'inventarios.devolucion_a_proveedor';
  override readonly version = 2;

  constructor(datos: DatosDeDevolucionAProveedor) {
    super(datos);
  }
}

/** Una nota de crédito rebajó el costo de entradas recibidas. Se publica tras confirmar. */
export class CostoAjustado extends EventoDominio<DatosDeCostoAjustado> {
  readonly nombre = 'inventarios.costo_ajustado';
  override readonly version = 2;

  constructor(datos: DatosDeCostoAjustado) {
    super(datos);
  }
}

/** Una mitad de un traslado entre bodegas (la salida o su recepción); informativo y sin dinero. Se publica tras confirmar. */
export class TrasladoRegistrado extends EventoDominio<DatosDeTrasladoRegistrado> {
  readonly nombre = 'inventarios.traslado_registrado';

  constructor(datos: DatosDeTrasladoRegistrado) {
    super(datos);
  }
}

/** Se anuló un documento del kardex. Se publica tras confirmar. */
export class DocumentoDeInventarioAnulado extends EventoDominio<DatosDeDocumentoAnulado> {
  readonly nombre = 'inventarios.documento_anulado';
  override readonly version = 2;

  constructor(datos: DatosDeDocumentoAnulado) {
    super(datos);
  }
}

/** El costo de salidas ya registradas cambió. Se publica tras confirmar. */
export class CostoRecalculado extends EventoDominio<DatosDeCostoRecalculado> {
  readonly nombre = 'inventarios.costo_recalculado';
  override readonly version = 2;

  constructor(datos: DatosDeCostoRecalculado) {
    super(datos);
  }
}

/** La SAT autorizó otro método de costeo (rige desde el 1 de enero siguiente). Se publica tras confirmar. */
export class MetodoDeCosteoCambiado extends EventoDominio<DatosDeMetodoCambiado> {
  readonly nombre = 'inventarios.metodo_cambiado';

  constructor(datos: DatosDeMetodoCambiado) {
    super(datos);
  }
}

/** Se cerró un mes del inventario. Se publica tras confirmar. */
export class MesDeInventarioCerrado extends EventoDominio<DatosDeMes> {
  readonly nombre = 'inventarios.mes_cerrado';

  constructor(datos: DatosDeMes) {
    super(datos);
  }
}

/** Se reabrió el último mes cerrado del inventario. Se publica tras confirmar. */
export class MesDeInventarioReabierto extends EventoDominio<DatosDeMes> {
  readonly nombre = 'inventarios.mes_reabierto';

  constructor(datos: DatosDeMes) {
    super(datos);
  }
}

/** Se registró una estimación de deterioro a valor neto realizable. Se publica tras confirmar. */
export class DeterioroRegistrado extends EventoDominio<DatosDeDeterioro> {
  readonly nombre = 'inventarios.deterioro_registrado';
  override readonly version = 2;

  constructor(datos: DatosDeDeterioro) {
    super(datos);
  }
}

/** Se revirtió parte de la estimación de deterioro. Se publica tras confirmar. */
export class DeterioroRevertido extends EventoDominio<DatosDeDeterioro> {
  readonly nombre = 'inventarios.deterioro_revertido';
  override readonly version = 2;

  constructor(datos: DatosDeDeterioro) {
    super(datos);
  }
}

/** Se anuló un deterioro o una reversión. Se publica tras confirmar. */
export class DeterioroAnulado extends EventoDominio<DatosDeDeterioroAnulado> {
  readonly nombre = 'inventarios.deterioro_anulado';
  override readonly version = 2;

  constructor(datos: DatosDeDeterioroAnulado) {
    super(datos);
  }
}

/** Un faltante ya aprobado recibió el soporte que le faltaba. Se publica tras confirmar. */
export class SoporteDeFaltanteCompletado extends EventoDominio<DatosDeSoporteCompletado> {
  readonly nombre = 'inventarios.soporte_de_faltante_completado';

  constructor(datos: DatosDeSoporteCompletado) {
    super(datos);
  }
}

type DatosDeSoporteRetirado = EventosDominio['inventarios.soporte_de_faltante_retirado'];

/** Un faltante ya aprobado quedó sin soporte. Se publica tras confirmar. */
export class SoporteDeFaltanteRetirado extends EventoDominio<DatosDeSoporteRetirado> {
  readonly nombre = 'inventarios.soporte_de_faltante_retirado';

  constructor(datos: DatosDeSoporteRetirado) {
    super(datos);
  }
}
