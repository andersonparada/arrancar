/** Lo que se dice cuando la base rechaza un valor repetido de los pagos a proveedores. */
export const UNICOS_DE_PAGOS: Readonly<Record<string, string>> = {
  aplicaciones_de_pagos_retencion_una_vez:
    'Otro pago de este documento ya descontó su retención; vuelva a abrir la ventana.',
  pagos_idempotencia_unica: 'Ese pago ya se envió con otros datos. Revise la lista de pagos.',
};
