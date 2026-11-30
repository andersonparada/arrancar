import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import type { ComprasDeInventarioDesdeCaja } from '../aplicacion/puertos/puertos-de-movimientos.js';

/** La entrada por «compra sin factura» (§7.3) la atiende Inventarios en su paso VCJ-3, que aún no está unido. */
export class CompraSinFacturaNoDisponible extends ReglaDeNegocioInfringida {
  readonly codigo = 'compra_sin_factura_no_disponible';

  constructor() {
    super('Inventarios todavía no recibe compras sin factura desde la caja.');
  }
}

/**
 * Hasta que Inventarios atienda la orden `inventarios.registrar_compra_sin_factura` (VCJ-3), la compra desde la caja se
 * rechaza sin tocar nada: el movimiento y la entrada de mercadería deben nacer juntos o ninguno.
 */
export class ComprasDeInventarioPendiente implements ComprasDeInventarioDesdeCaja {
  async registrar(): Promise<{ documentoId: string }> {
    throw new CompraSinFacturaNoDisponible();
  }
}
