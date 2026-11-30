/** Lo que se decide con un cheque de apertura anulado (bandeja de Cuentas por pagar). */
export const DECISIONES_DE_CHEQUE_ANULADO = ['reconocida', 'descartada'] as const;
export type DecisionDeChequeAnulado = (typeof DECISIONES_DE_CHEQUE_ANULADO)[number];

/** Por qué se descarta la deuda; `pagada_antes_del_corte` la asienta Contabilidad contra Proveedores (P-3). */
export const CAUSAS_DE_DESCARTE = ['ya_pagada', 'pagada_antes_del_corte', 'no_se_debe', 'prescrita'] as const;
export type CausaDeDescarte = (typeof CAUSAS_DE_DESCARTE)[number];

/** Qué es la deuda reconocida (P-5): el mismo tercero puede ser proveedor en una deuda y socio en otra. */
export const NATURALEZAS_DE_DEUDA = ['proveedor', 'acreedor_vario', 'remuneracion', 'socio'] as const;
export type NaturalezaDeDeuda = (typeof NATURALEZAS_DE_DEUDA)[number];

/** Con qué se pagó la deuda `ya_pagada` después del corte. */
export const MEDIOS_DEL_PAGO_SUSTITUTO = ['cuenta_bancaria', 'efectivo'] as const;
export type MedioDelPagoSustituto = (typeof MEDIOS_DEL_PAGO_SUSTITUTO)[number];

export const ESTADOS_DE_DECISION = ['vigente', 'deshecha'] as const;
export type EstadoDeDecision = (typeof ESTADOS_DE_DECISION)[number];
