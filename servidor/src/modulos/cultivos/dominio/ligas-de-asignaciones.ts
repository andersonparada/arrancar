import type { MovimientoLigado } from '../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { CambioDeMovimiento } from '../../core/contratos/bancos.contratos.js';

/** De un movimiento de Bancos con asignaciones: si queda alguna vigente o ya todas están anuladas. */
export interface AsignacionesDeUnMovimiento {
  movimientoId: string;
  vigentes: boolean;
}

/** `desmarcar` no toca lo asignado. */
const CON_ASIGNACION_VIGENTE: readonly CambioDeMovimiento[] = [
  'anular',
  'blanquear',
  'corregir',
  'eliminar',
  'reclasificar',
];

/** Anuladas, la asignación sigue citando al movimiento: no se borra (blanquear un cheque lo borra). */
const CON_TODO_ANULADO: readonly CambioDeMovimiento[] = ['blanquear', 'eliminar'];

/**
 * Lo que Bancos no debe ofrecer de un movimiento con costos asignados: lo que rechazan el aviso de Cultivos, los
 * disparadores (con el módulo apagado) y la llave de las asignaciones.
 */
export const movimientosLigadosACostos = (asignaciones: readonly AsignacionesDeUnMovimiento[]): MovimientoLigado[] =>
  asignaciones.map(({ movimientoId, vigentes }) => ({
    movimientoId,
    impide: vigentes ? CON_ASIGNACION_VIGENTE : CON_TODO_ANULADO,
    liga: { modulo: 'cultivos', clase: 'costos', situacion: vigentes ? 'vigente' : 'anulada', documentos: [] },
  }));
