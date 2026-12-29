/** Los que una persona puede escribir. */
export const TIPOS_MANUALES = ['diario', 'ajuste', 'reclasificacion', 'apertura', 'correccion'] as const;

/** La de cierre y la de traslado las escribe el cierre del ejercicio; la automática solo nace de un hecho de otro módulo. */
export const TIPOS_DE_PARTIDA = [
  'diario',
  'ajuste',
  'reclasificacion',
  'apertura',
  'cierre',
  'correccion',
  'automatica',
  'traslado',
] as const;
export type TipoDePartida = (typeof TIPOS_DE_PARTIDA)[number];

/** Las que calcula el cierre del ejercicio: no se tocan a mano. */
export const TIPOS_DEL_CIERRE_ANUAL = ['cierre', 'traslado'] as const satisfies readonly TipoDePartida[];

/** Lo único que acepta el período 13 de cierre (CT-P10). */
export const TIPOS_DEL_PERIODO_13: readonly TipoDePartida[] = ['ajuste', 'correccion'];

export const ESTADOS_DE_PARTIDA = ['borrador', 'por_aprobar', 'contabilizada', 'anulada'] as const;
export type EstadoDePartida = (typeof ESTADOS_DE_PARTIDA)[number];

/** Estados en los que la partida aún no afecta saldos ni tiene número. */
export const ESTADOS_SIN_NUMERO: readonly EstadoDePartida[] = ['borrador', 'por_aprobar'];

/** Tope de la glosa y del motivo de anulación (columnas de la base). */
export const LARGO_MAXIMO_DE_GLOSA = 500;
/** La reversa antepone «Reversa de la partida N: » al motivo; así la glosa nunca pasa de 500. */
export const LARGO_MAXIMO_DEL_MOTIVO_DE_REVERSA = 450;
