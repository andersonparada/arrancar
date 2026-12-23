import type { CompraDelCosto } from '../../../../core/contratos/activos-fijos-puente.contratos.js';
import type { LineaPlanificada } from '../plan-de-hecho.js';
import type { HistoriaPedida } from '../salidas-de-la-puente.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';

/** A qué gasto y a qué ajustes va lo que sale de la puente de compras de activos (CT-ORI-g). */
export type Lado = 'debe' | 'haber';

export const contrario = (lado: Lado): Lado => (lado === 'debe' ? 'haber' : 'debe');

export const enElLado = (lado: Lado, monto: number) =>
  lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto };

export const gastoDelConcepto = (concepto: string | null) => ({ rol: 'gasto_por_concepto', llave: concepto }) as const;

/** El gasto (o la cuenta que haga sus veces) y, aparte, el IVA no acreditable (sin enlace propio, a la misma). */
export function lineasDeGasto(
  compra: Pick<CompraDelCosto, 'costoCentavos' | 'ivaNoAcreditableCentavos'>,
  gasto: Pick<LineaPlanificada, 'rol' | 'llave'>,
  lado: Lado,
): LineaPlanificada[] {
  const { costoCentavos, ivaNoAcreditableCentavos: iva } = compra;
  return [
    { ...gasto, ...enElLado(lado, costoCentavos - iva) },
    { rol: 'iva_no_acreditable', alternativa: gasto, ...enElLado(lado, iva) },
  ];
}

export const ajustes = (lado: Lado, monto: number): LineaPlanificada => ({
  rol: 'ajustes_de_ejercicios_anteriores',
  ...enElLado(lado, monto),
});

/**
 * Las líneas de resultados y de ajustes de una salida de otro ejercicio, según la historia de la línea: los ajustes van
 * siempre de últimos. `concepto` es el del gasto; el IVA no acreditable se separa solo de la parte que va a él.
 */
export function lineasRepartidas(
  pedida: HistoriaPedida,
  reparto: { resultados: number; ajustes: number },
  concepto: string | null,
): LineaPlanificada[] {
  const { montoCentavos, ivaNoAcreditableCentavos, esNota } = pedida;
  const lado: Lado = esNota ? 'haber' : 'debe';
  const resultados = Math.abs(reparto.resultados);
  const iva = Math.round((ivaNoAcreditableCentavos * resultados) / montoCentavos);
  const enResultados = esNota
    ? [{ ...RECUPERACION_DE_COSTOS, ...enElLado(lado, resultados) }]
    : lineasDeGasto({ costoCentavos: resultados, ivaNoAcreditableCentavos: iva }, gastoDelConcepto(concepto), lado);
  return [...enResultados, ajustes(lado, Math.abs(reparto.ajustes))];
}
