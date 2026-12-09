import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';

export type LiquidacionDeLaPartida = NonNullable<PartidaEnMonedaExtranjera['liquidaciones']>[number];

/** Una fila que rebaja o rebajó el saldo de un documento, vista al inicio y al final del mes (montos en la moneda del documento). */
export interface HechoDeLiquidacion {
  documentoId: string;
  clase: LiquidacionDeLaPartida['clase'];
  montoCentavos: number;
  enQuetzalesCentavos: number;
  /** ¿Contaba para el saldo el día anterior al mes? (las mismas reglas del saldo al corte). */
  cuentaAlInicio: boolean;
  /** ¿Cuenta para el saldo al último día del mes? */
  cuentaAlFinal: boolean;
  /** Desde qué día cuenta (para fechar la liquidación). */
  desde: string;
  /** Desde qué día dejó de contar (una anulación); `null` si no se anuló. */
  hasta: string | null;
}

/** Los días del mes consultado, `AAAA-MM-DD`. */
export interface RangoDelMes {
  desde: string;
  hasta: string;
}

/** Una fecha que cae fuera del mes se lleva al borde: la liquidación se muestra dentro del mes. */
function dentroDelMes(fecha: string, { desde, hasta }: RangoDelMes): string {
  if (fecha < desde) return desde;
  return fecha > hasta ? hasta : fecha;
}

/** 1 si la fila rebaja (empieza a contar, o el documento nació en el mes), -1 si reabre (dejó de contar), 0 si no es del mes. */
function signoDe(hecho: HechoDeLiquidacion, nacioEnElMes: boolean): -1 | 0 | 1 {
  if (hecho.cuentaAlFinal) return nacioEnElMes || !hecho.cuentaAlInicio ? 1 : 0;
  return !nacioEnElMes && hecho.cuentaAlInicio ? -1 : 0;
}

/** Una fila vista en el mes: rebaja si empieza a contar y reabre si dejó de contar. */
function liquidacionDe(
  hecho: HechoDeLiquidacion,
  { rango, nacioEnElMes }: { rango: RangoDelMes; nacioEnElMes: boolean },
): LiquidacionDeLaPartida | null {
  const signo = signoDe(hecho, nacioEnElMes);
  if (signo === 0) return null;
  return {
    fecha: signo === 1 ? dentroDelMes(hecho.desde, rango) : rango.desde,
    montoCentavos: signo * hecho.montoCentavos,
    enQuetzalesCentavos: signo * hecho.enQuetzalesCentavos,
    clase: hecho.clase,
  };
}

/**
 * Las liquidaciones de un documento en el mes, de modo que `saldo al inicio − Σ liquidaciones = saldo al final`
 * (lo exige el cálculo del diferencial). Cada fila que no contaba al inicio y cuenta al final rebaja (positiva); la que sí
 * contaba y ya no (un pago o ajuste anulado en el mes) reabre (negativa, con su monto y quetzales invertidos).
 * La reapertura se fecha el **primer día del mes** y va antes que las positivas: deshace lo que ya estaba en el saldo
 * inicial, así un pago sustituto con fecha anterior a la anulación nunca encuentra la partida sin saldo. Si el
 * documento nació en el mes parte de cero: cuenta todo lo que cuenta al final. Lo que nació y se anuló dentro del mes no
 * deja rastro.
 */
export function liquidacionesDelMes(
  hechos: readonly HechoDeLiquidacion[],
  contexto: { rango: RangoDelMes; nacioEnElMes: boolean },
): LiquidacionDeLaPartida[] {
  return hechos
    .map((hecho) => liquidacionDe(hecho, contexto))
    .filter((liquidacion) => liquidacion !== null)
    .sort((a, b) => Math.sign(a.montoCentavos) - Math.sign(b.montoCentavos));
}
