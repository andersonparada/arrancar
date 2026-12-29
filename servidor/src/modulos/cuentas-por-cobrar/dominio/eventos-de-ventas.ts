import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/cuentas-por-cobrar-certificacion.contratos.js';
import '../../core/contratos/cuentas-por-cobrar-ventas.contratos.js';

export type DatosDeVentaRegistrada = EventosDominio['cuentas-por-cobrar.venta_registrada'];

/** Se registró una venta (la escuchará Contabilidad). */
export class VentaRegistrada extends EventoDominio<DatosDeVentaRegistrada> {
  readonly nombre = 'cuentas-por-cobrar.venta_registrada';

  constructor(datos: DatosDeVentaRegistrada) {
    super(datos);
  }
}

export type DatosDeVentaAnulada = EventosDominio['cuentas-por-cobrar.venta_anulada'];

/** Se anuló una venta: lo que registró queda revertido. */
export class VentaAnulada extends EventoDominio<DatosDeVentaAnulada> {
  readonly nombre = 'cuentas-por-cobrar.venta_anulada';

  constructor(datos: DatosDeVentaAnulada) {
    super(datos);
  }
}

export type DatosDeVentaEntregada = EventosDominio['cuentas-por-cobrar.venta_entregada'];

/** Se entregó un pedido: es la venta para Contabilidad (§4.5). */
export class VentaEntregada extends EventoDominio<DatosDeVentaEntregada> {
  readonly nombre = 'cuentas-por-cobrar.venta_entregada';

  constructor(datos: DatosDeVentaEntregada) {
    super(datos);
  }
}

export type DatosDeVentaCertificada = EventosDominio['cuentas-por-cobrar.venta_certificada'];

/** La venta pendiente ya tiene factura: Contabilidad deshace su partida de «por certificar». */
export class VentaCertificada extends EventoDominio<DatosDeVentaCertificada> {
  readonly nombre = 'cuentas-por-cobrar.venta_certificada';

  constructor(datos: DatosDeVentaCertificada) {
    super(datos);
  }
}

export type DatosDeVentaSinFacturaAjustada = EventosDominio['cuentas-por-cobrar.venta_sin_factura_ajustada'];

/** Se confirmó el ajuste de fin de mes de una venta que seguía sin factura. */
export class VentaSinFacturaAjustada extends EventoDominio<DatosDeVentaSinFacturaAjustada> {
  readonly nombre = 'cuentas-por-cobrar.venta_sin_factura_ajustada';

  constructor(datos: DatosDeVentaSinFacturaAjustada) {
    super(datos);
  }
}
