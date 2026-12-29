/** Una ficha genérica («Consumidor final», «CF») no dice quién es: no puede llevar un pacto ni guardar un saldo. */
const SIN_NOMBRE = /^\s*(consumidor final|c\/?f)\s*$/i;

export const esFichaSinNombre = (nombre: string): boolean => SIN_NOMBRE.test(nombre);
