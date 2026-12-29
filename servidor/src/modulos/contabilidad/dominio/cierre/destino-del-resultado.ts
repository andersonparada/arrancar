/** A dónde pasa la ganancia o pérdida de un año cerrado. */
export const DESTINOS_DEL_RESULTADO = ['capital', 'resultados_acumulados'] as const;
export type DestinoDelResultado = (typeof DESTINOS_DEL_RESULTADO)[number];
