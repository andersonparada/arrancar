/**
 * La pregunta de Bancos por los movimientos que otro módulo tiene ligados (ver `mediador.contratos.ts`): con ella no
 * ofrece en sus pantallas lo que ese módulo rechazaría y dice por qué.
 */

import type { CambioDeMovimiento } from './bancos.contratos.js';

/**
 * En qué caso está el documento que generó un movimiento (liga `origen`), cuando la salida no es simplemente «anúlelo
 * desde el módulo». Códigos cerrados: el texto lo arma la pantalla. Sin ids ni números.
 */
export type CasoDeOrigen =
  | 'pago_cobrado'
  | 'retiro_cobrado'
  | 'retiro_cobrado_liquidado'
  | 'anticipo_cobrado'
  | 'anticipo_cobrado_liquidado'
  | 'anticipo_con_gastos'
  | 'anticipo_liquidado'
  | 'fondo_no_asignado'
  | 'fondo_cerrado'
  | 'fondo_disminucion'
  | 'fondo_apertura_cobrada'
  | 'fondo_aumento_cobrado'
  | 'fondo_usado'
  | 'fondo_aumento_sin_saldo'
  | 'reposicion_cobrada'
  | 'reposicion_sin_efectivo'
  | 'deposito_de_caja'
  | 'pago_sustituto'
  | 'retiro_de_planilla_liquidado'
  | 'revisar_en_planilla';

/** Los casos en que el banco ya pagó (está marcado en una conciliación). */
const CASOS_COBRADOS: readonly CasoDeOrigen[] = [
  'pago_cobrado',
  'retiro_cobrado',
  'retiro_cobrado_liquidado',
  'anticipo_cobrado',
  'anticipo_cobrado_liquidado',
  'reposicion_cobrada',
  'fondo_apertura_cobrada',
  'fondo_aumento_cobrado',
];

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
  /** Solo en `origen`; sin él, se anula desde el módulo. */
  caso?: CasoDeOrigen;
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

/** La liga `origen` de un movimiento generado por ese módulo y que no se anula desde Bancos. */
export const ligadoPorSuOrigen = (modulo: string, movimientoId: string, caso?: CasoDeOrigen): MovimientoLigado => ({
  movimientoId,
  impide: ['anular'],
  liga: {
    modulo,
    clase: 'origen',
    situacion: caso && CASOS_COBRADOS.includes(caso) ? 'cobrado' : 'vigente',
    ...(caso && { caso }),
    documentos: [],
  },
});

/** Varios movimientos del mismo módulo en el mismo caso. */
export const ligadosPorSuOrigen = (
  modulo: string,
  movimientoIds: readonly string[],
  caso?: CasoDeOrigen,
): MovimientoLigado[] => movimientoIds.map((movimientoId) => ligadoPorSuOrigen(modulo, movimientoId, caso));
