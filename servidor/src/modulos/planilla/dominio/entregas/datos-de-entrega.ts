/** Las dos formas en que un anticipo sale en efectivo y deja constancia de entrega (§37.20). */
export const FORMAS_DE_ENTREGA = ['efectivo_sin_banco', 'efectivo_de_retiro'] as const;

export type FormaDeEntrega = (typeof FORMAS_DE_ENTREGA)[number];
