/**
 * Lo que recupera un costo de un año anterior va a otros ingresos con su llave: quien la enlace lo separa del resto; sin
 * enlace propio usa la cuenta general (decisión 10).
 */
export const LLAVE_DE_RECUPERACION = 'recuperacion_de_costos';

export const RECUPERACION_DE_COSTOS = { rol: 'otros_ingresos', llave: LLAVE_DE_RECUPERACION } as const;
