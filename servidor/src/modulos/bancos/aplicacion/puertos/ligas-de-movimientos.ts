import type { LigaDeMovimiento } from '../../../core/contratos/bancos-movimientos-ligados.contratos.js';
import type { CambioDeMovimiento } from '../../../core/contratos/bancos.contratos.js';

/** Lo que hace falta de un movimiento para saber qué le impiden los demás módulos. */
export interface MovimientoPorConsultar {
  id: string;
  /** El módulo para el que la nota está marcada; nulo si no lo está. */
  marcadaParaModulo: string | null;
  /** El módulo que lo generó; nulo si nació en Bancos. */
  moduloDeOrigen: string | null;
}

/** Lo que otros módulos dicen de un movimiento: lo que no dejan hacer con él y con qué lo tienen ligado. */
export interface LigasDeUnMovimiento {
  impide: readonly CambioDeMovimiento[];
  /** Lo vigente manda: lo ya anulado solo viene si no queda nada vigente. */
  ligas: readonly LigaDeMovimiento[];
}

/** Lo que otros módulos no dejan hacer con un movimiento (lo tienen ligado, o lo generaron o marcaron y están apagados). */
export interface LigasDeMovimientos {
  /** Una sola consulta para toda la lista. Un movimiento sin nada impedido no aparece. */
  de(movimientos: readonly MovimientoPorConsultar[]): Promise<ReadonlyMap<string, LigasDeUnMovimiento>>;
}
