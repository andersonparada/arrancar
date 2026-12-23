/** Un campo de tipo número entrega un número: la edición guarda siempre el monto como texto. */
export const montoEscrito = (valor: string | number | null | undefined): string => String(valor ?? '');
