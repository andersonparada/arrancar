import type { CambioDeMovimiento } from '../../../core/contratos/bancos.contratos.js';

/** Lo que hace falta de un movimiento para saber qué le impiden los demás módulos. */
export interface MovimientoPorConsultar {
  id: string;
  /** El módulo para el que la nota está marcada; nulo si no lo está. */
  marcadaParaModulo: string | null;
}

/** Lo que otros módulos no dejan hacer con un movimiento (lo tienen ligado, o lo marcaron y están apagados). */
export interface LigasDeMovimientos {
  /** Una sola consulta para toda la lista. Un movimiento sin nada impedido no aparece. */
  impedidos(
    movimientos: readonly MovimientoPorConsultar[],
  ): Promise<ReadonlyMap<string, readonly CambioDeMovimiento[]>>;
}
