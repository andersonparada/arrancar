/** La caja exige Bancos (el dinero termina en una cuenta) y su función encendida; sin ello no sale en el menú. */
export const FUNCION_DE_CAJA = 'cuentas-por-cobrar.funciones.caja';

export const CON_CAJA = { requiereModulo: 'bancos', requiereFuncion: FUNCION_DE_CAJA } as const;
