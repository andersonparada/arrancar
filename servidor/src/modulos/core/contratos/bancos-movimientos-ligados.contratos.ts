/**
 * La pregunta de Bancos por los movimientos que otro módulo tiene ligados (ver `mediador.contratos.ts`): con ella no
 * ofrece en sus pantallas lo que ese módulo rechazaría.
 */

import type { CambioDeMovimiento } from './bancos.contratos.js';

/** Un movimiento que otro módulo tiene ligado y los cambios que por eso rechaza. */
export interface MovimientoLigado {
  movimientoId: string;
  impide: readonly CambioDeMovimiento[];
}

declare module './mediador.contratos.js' {
  interface PreguntasEntreModulos {
    /**
     * De esos movimientos, cuáles tiene ligados quien responde (un pago, un cobro o un costo asignado) y qué cambios
     * rechaza por eso. Una sola consulta por módulo para toda la lista; se responde también con el módulo apagado,
     * porque lo que guardó sigue mandando.
     */
    'bancos.movimientos_ligados': {
      datos: { movimientoIds: readonly string[] };
      respuesta: MovimientoLigado[];
    };
  }
}
