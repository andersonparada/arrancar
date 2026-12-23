/**
 * La pregunta de Bancos por los movimientos que otro módulo tiene ligados (ver `mediador.contratos.ts`): con ella no
 * ofrece en sus pantallas lo que ese módulo rechazaría y dice por qué.
 */

import type { CambioDeMovimiento } from './bancos.contratos.js';

/** Lo que un módulo dice de un movimiento que tiene ligado; la pantalla arma con ello la explicación y la salida. */
export interface LigaDeMovimiento {
  /** La clave del módulo que liga. */
  modulo: string;
  /**
   * Qué liga: pagos que aplican la nota, cobros que ella respalda, costos asignados o (`origen`) el documento del
   * módulo que generó el movimiento y por el que este se anula desde allí.
   */
  clase: 'pagos' | 'cobros' | 'costos' | 'origen';
  /**
   * `vigente_en_parte`: los pagos no aplican todo el monto. `rechazada`: el cheque del cobro fue rechazado. `cobrado`
   * (solo en `origen`): ya está marcado en una conciliación y por eso el módulo no lo anula.
   */
  situacion: 'vigente' | 'vigente_en_parte' | 'rechazada' | 'anulada' | 'cobrado';
  /** Los documentos que ligan, con el número como se escribe en su módulo; vacío en costos, en `origen` y en lo anulado. */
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
     * el módulo apagado, porque lo que guardó sigue mandando. Toda liga nueva de un movimiento la responde, igual que
     * todo módulo que rechace anular lo que generó.
     */
    'bancos.movimientos_ligados': {
      datos: {
        movimientoIds: readonly string[];
        /** De esos, los que generó cada módulo (por su clave): quien responde `origen` mira solo los suyos. */
        generadosPor: Readonly<Record<string, readonly string[]>>;
      };
      respuesta: MovimientoLigado[];
    };
  }
}

/**
 * La respuesta por los movimientos que ese módulo generó y cuyo documento sigue en pie: Bancos no los anula (se anulan
 * desde el módulo). Lo demás ya no se ofrece de ningún movimiento con origen.
 */
export const ligadosPorSuOrigen = (
  modulo: string,
  movimientoIds: readonly string[],
  situacion: 'vigente' | 'cobrado' = 'vigente',
): MovimientoLigado[] =>
  movimientoIds.map((movimientoId) => ({
    movimientoId,
    impide: ['anular'],
    liga: { modulo, clase: 'origen', situacion, documentos: [] },
  }));
