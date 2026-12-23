/**
 * La pregunta de Bancos por los movimientos que otro módulo tiene ligados (ver `mediador.contratos.ts`): con ella no
 * ofrece en sus pantallas lo que ese módulo rechazaría y dice por qué.
 */

import type { CambioDeMovimiento } from './bancos.contratos.js';

/** Lo que un módulo dice de un movimiento que tiene ligado; la pantalla arma con ello la explicación y la salida. */
export interface LigaDeMovimiento {
  /** La clave del módulo que liga. */
  modulo: string;
  /** Qué liga: pagos que aplican la nota, cobros que ella respalda o costos asignados. */
  clase: 'pagos' | 'cobros' | 'costos';
  /** `vigente_en_parte`: los pagos no aplican todo el monto. `rechazada`: el cheque del cobro fue rechazado. */
  situacion: 'vigente' | 'vigente_en_parte' | 'rechazada' | 'anulada';
  /** Los documentos que ligan, con el número como se escribe en su módulo; vacío en costos y en lo ya anulado. */
  documentos: readonly { id: string; numero: string }[];
}

/** Un movimiento que otro módulo tiene ligado, los cambios que por eso rechaza y la liga. */
export interface MovimientoLigado {
  movimientoId: string;
  impide: readonly CambioDeMovimiento[];
  liga: LigaDeMovimiento;
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /**
     * De esos movimientos, cuáles tiene ligados quien responde (un pago, un cobro o un costo asignado), qué cambios
     * rechaza por eso y con qué documentos. Una sola consulta por módulo para toda la lista; se responde también con
     * el módulo apagado, porque lo que guardó sigue mandando. Toda liga nueva de un movimiento sin origen la responde.
     */
    'bancos.movimientos_ligados': {
      datos: { movimientoIds: readonly string[] };
      respuesta: MovimientoLigado[];
    };
  }
}
