import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';

/** «Recibir» una línea cuando el proveedor tiene una entrada sin factura del mismo artículo (409). */
export class HayEntradasSinFactura extends RecursoDuplicado {
  override readonly codigo = 'hay_entradas_sin_factura';

  constructor(entradas: readonly string[]) {
    super(
      `Este proveedor tiene mercadería sin factura del mismo artículo (${entradas.join(', ')}). Ligue la factura a ` +
        'esa entrada o, si es otra entrega, confírmelo con su motivo.',
    );
  }
}
