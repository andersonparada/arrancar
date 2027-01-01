import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type {
  DatosDeBajaDePagoDeCompra,
  DatosDePagoDeCompra,
  DatosDeRetencionAbsorbidaRevertida,
} from '../../core/contratos/libro-de-compras-pagos.contratos.js';

export class PagoDeCompraRegistrado extends EventoDominio<DatosDePagoDeCompra> {
  readonly nombre = 'libro-de-compras.pago_registrado';

  constructor(datos: DatosDePagoDeCompra) {
    super(datos);
  }
}

export class PagoDeCompraAclarado extends EventoDominio<DatosDePagoDeCompra> {
  readonly nombre = 'libro-de-compras.pago_aclarado';

  constructor(datos: DatosDePagoDeCompra) {
    super(datos);
  }
}

export class PagoDeCompraAnulado extends EventoDominio<DatosDeBajaDePagoDeCompra> {
  readonly nombre = 'libro-de-compras.pago_anulado';

  constructor(datos: DatosDeBajaDePagoDeCompra) {
    super(datos);
  }
}

export class RetencionAbsorbidaRevertida extends EventoDominio<DatosDeRetencionAbsorbidaRevertida> {
  readonly nombre = 'libro-de-compras.retencion_absorbida_revertida';

  constructor(datos: DatosDeRetencionAbsorbidaRevertida) {
    super(datos);
  }
}

export class RetencionAbsorbidaAnulada extends EventoDominio<DatosDeBajaDePagoDeCompra> {
  readonly nombre = 'libro-de-compras.retencion_absorbida_anulada';

  constructor(datos: DatosDeBajaDePagoDeCompra) {
    super(datos);
  }
}
