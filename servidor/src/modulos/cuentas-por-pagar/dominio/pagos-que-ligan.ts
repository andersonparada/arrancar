import type { MovimientoLigado } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { CambioDeMovimiento } from '../../core/contratos/bancos.contratos.js';
import type { EstadoDeUnPago, FormaDePago } from './pagos.js';

/** De un pago con movimiento de Bancos, lo que decide qué cambios rechaza. */
export interface PagoDeUnMovimiento {
  movimientoId: string;
  forma: FormaDePago;
  estado: EstadoDeUnPago;
}

const CON_PAGO_VIGENTE: readonly CambioDeMovimiento[] = ['desmarcar', 'eliminar', 'reclasificar'];

/**
 * Lo que `AtenderMovimientoPorCambiar` rechazaría: con una nota ligada vigente, todo; con solo pagos anulados,
 * eliminar (la llave del pago lo sigue citando). Lo que este módulo emitió ya lo protege su origen.
 */
export function movimientosLigadosAPagos(pagos: readonly PagoDeUnMovimiento[]): MovimientoLigado[] {
  const ids = [...new Set(pagos.map(({ movimientoId }) => movimientoId))];
  return ids.flatMap((movimientoId) => {
    const suyos = pagos.filter((pago) => pago.movimientoId === movimientoId);
    const vigentes = suyos.filter(({ estado }) => estado === 'vigente');
    if (vigentes.some(({ forma }) => forma === 'nota_ligada')) return [{ movimientoId, impide: CON_PAGO_VIGENTE }];
    return vigentes.length === 0 ? [{ movimientoId, impide: ['eliminar'] }] : [];
  });
}
