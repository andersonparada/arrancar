import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import '../../core/contratos/ganaderia.contratos.js';

export type DatosDeCompraDeGanado = EventosDominio['ganaderia.compra_de_ganado_registrada'];

/** Se registró una compra de ganado (lo escuchará Contabilidad en GA-2). */
export class CompraDeGanadoRegistrada extends EventoDominio<DatosDeCompraDeGanado> {
  readonly nombre = 'ganaderia.compra_de_ganado_registrada';

  constructor(datos: DatosDeCompraDeGanado) {
    super(datos);
  }
}

/** Se anuló una compra de ganado: compensa a `compra_de_ganado_registrada`. */
export class CompraDeGanadoAnulada extends EventoDominio<DatosDeCompraDeGanado> {
  readonly nombre = 'ganaderia.compra_de_ganado_anulada';

  constructor(datos: DatosDeCompraDeGanado) {
    super(datos);
  }
}

/** Se ligaron o se quitaron líneas del libro de compras: las líneas del evento dicen cómo quedó. */
export class CompraDeGanadoLigada extends EventoDominio<DatosDeCompraDeGanado> {
  readonly nombre = 'ganaderia.compra_de_ganado_ligada';

  constructor(datos: DatosDeCompraDeGanado) {
    super(datos);
  }
}

export type DatosDeVentaDeGanado = EventosDominio['ganaderia.venta_de_ganado_registrada'];

/** Se registró una venta de ganado (lo escuchará Contabilidad en GA-2). */
export class VentaDeGanadoRegistrada extends EventoDominio<DatosDeVentaDeGanado> {
  readonly nombre = 'ganaderia.venta_de_ganado_registrada';

  constructor(datos: DatosDeVentaDeGanado) {
    super(datos);
  }
}

/** Se anuló una venta de ganado: compensa a `venta_de_ganado_registrada`. */
export class VentaDeGanadoAnulada extends EventoDominio<DatosDeVentaDeGanado> {
  readonly nombre = 'ganaderia.venta_de_ganado_anulada';

  constructor(datos: DatosDeVentaDeGanado) {
    super(datos);
  }
}

/** Se ligó o se desligó el documento de la venta (sin `documento`, quedó desligada). */
export class VentaDeGanadoLigada extends EventoDominio<DatosDeVentaDeGanado> {
  readonly nombre = 'ganaderia.venta_de_ganado_ligada';

  constructor(datos: DatosDeVentaDeGanado) {
    super(datos);
  }
}

export type DatosDeBajaDeGanado = EventosDominio['ganaderia.baja_registrada'];

/** Un animal salió del hato (lo escuchará Contabilidad en GA-2). */
export class BajaRegistrada extends EventoDominio<DatosDeBajaDeGanado> {
  readonly nombre = 'ganaderia.baja_registrada';

  constructor(datos: DatosDeBajaDeGanado) {
    super(datos);
  }
}

/** Se anuló una baja: compensa a `baja_registrada`. */
export class BajaAnulada extends EventoDominio<DatosDeBajaDeGanado> {
  readonly nombre = 'ganaderia.baja_anulada';

  constructor(datos: DatosDeBajaDeGanado) {
    super(datos);
  }
}
