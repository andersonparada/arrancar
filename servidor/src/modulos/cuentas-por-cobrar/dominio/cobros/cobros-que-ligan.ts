import type { MovimientoLigado } from '../../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { CambioDeMovimiento } from '../../../core/contratos/bancos.contratos.js';

/** De un cobro con nota ligada, lo que decide qué cambios rechaza. */
export interface CobroDeUnaNota {
  movimientoId: string;
  estado: string;
}

const CON_COBRO_EN_EFECTO: readonly CambioDeMovimiento[] = ['desmarcar', 'eliminar', 'reclasificar'];

/**
 * Lo que `AtenderMovimientoPorCambiar` rechazaría: con un cobro vigente o rechazado, todo; con solo anulados,
 * eliminar (el cobro lo sigue citando). Las notas de depósito las protege su origen.
 */
export function movimientosLigadosACobros(cobros: readonly CobroDeUnaNota[]): MovimientoLigado[] {
  const ids = [...new Set(cobros.map(({ movimientoId }) => movimientoId))];
  return ids.map((movimientoId) => {
    const enEfecto = cobros.some((cobro) => cobro.movimientoId === movimientoId && cobro.estado !== 'anulado');
    return { movimientoId, impide: enEfecto ? CON_COBRO_EN_EFECTO : ['eliminar'] };
  });
}
