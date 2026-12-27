import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { DatosDeRestoDeCompra } from '../../core/contratos/inventarios-restos.contratos.js';

/** Se sacó del puente el resto de una línea que nunca se recibió. */
export class RestoDeCompraDescartado extends EventoDominio<DatosDeRestoDeCompra> {
  readonly nombre = 'inventarios.resto_de_compra_descartado';

  constructor(datos: DatosDeRestoDeCompra) {
    super(datos);
  }
}

/** El resto descartado vuelve a estar pendiente; los datos son los del descarte, con la fecha de la devolución. */
export class RestoDeCompraDevuelto extends EventoDominio<DatosDeRestoDeCompra> {
  readonly nombre = 'inventarios.resto_de_compra_devuelto';

  constructor(datos: DatosDeRestoDeCompra) {
    super(datos);
  }
}
