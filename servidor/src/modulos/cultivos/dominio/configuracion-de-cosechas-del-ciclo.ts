/** Qué hace una cosecha de coproducto sin el principal (`cultivos.cosechas.coproducto_aparte`). */
export type CoproductoAparte = 'equivalente_por_valor' | 'valor_neto' | 'rechazar';
/** Qué hace una cosecha de solo subproductos (`cultivos.cosechas.subproducto_aparte`). */
export type SubproductoAparte = 'valor_neto_con_tope' | 'sin_valor' | 'rechazar';
/** Qué hace una cosecha costeada con producción esperada que falta (`cultivos.cosechas.sin_produccion_esperada`). */
export type SinProduccionEsperada = 'avisar' | 'bloquear';

export const COPRODUCTO_APARTE_VALIDOS: readonly CoproductoAparte[] = [
  'equivalente_por_valor',
  'valor_neto',
  'rechazar',
];
export const SUBPRODUCTO_APARTE_VALIDOS: readonly SubproductoAparte[] = [
  'valor_neto_con_tope',
  'sin_valor',
  'rechazar',
];
export const SIN_PRODUCCION_ESPERADA_VALIDOS: readonly SinProduccionEsperada[] = ['avisar', 'bloquear'];

/**
 * La configuración de las cosechas que el ciclo copia en su primera cosecha y usa en todos sus cortes (ajuste C, respuesta
 * del 2026-12-15): un cambio posterior de la configuración rige solo para los ciclos que todavía no tienen cosechas.
 */
export interface ConfiguracionDeCosechasDelCiclo {
  coproductoAparte: CoproductoAparte;
  subproductoAparte: SubproductoAparte;
  sinProduccionEsperada: SinProduccionEsperada;
}
