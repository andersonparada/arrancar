/** Por qué el conteo del dinero guardado no cuadró (CXC-DG-C). Solo el faltante baja el saldo. */
export const TIPOS_DE_AJUSTE_DE_CONTEO = ['faltante', 'sobrante', 'saldo_inicial', 'dinero_del_dueno'] as const;
export type TipoDeAjusteDeConteo = (typeof TIPOS_DE_AJUSTE_DE_CONTEO)[number];

/** A dónde va un faltante. Hoy solo a pérdida: si alguien lo va a reponer, no se ajusta. */
export const DESTINOS_DEL_FALTANTE = ['perdida'] as const;
export type DestinoDelFaltante = (typeof DESTINOS_DEL_FALTANTE)[number];

export type EstadoDeAjusteDeConteo = 'vigente' | 'anulado';
