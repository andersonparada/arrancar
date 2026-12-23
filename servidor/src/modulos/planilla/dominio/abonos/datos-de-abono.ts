export const TIPOS_DE_ABONO = ['abono', 'reintegro'] as const;
export const FORMAS_DE_ABONO = ['efectivo', 'deposito', 'en_planilla', 'transferencia', 'cheque', 'por_banco'] as const;
export const ESTADOS_DE_ABONO = ['vigente', 'por_pagar', 'anulado'] as const;

export type TipoDeAbono = (typeof TIPOS_DE_ABONO)[number];
export type FormaDeAbono = (typeof FORMAS_DE_ABONO)[number];
export type EstadoDeAbono = (typeof ESTADOS_DE_ABONO)[number];
