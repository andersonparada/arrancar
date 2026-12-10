/** La fecha de hoy como `AAAA-MM-DD`, en la hora del equipo del operador. */
export function hoyEnIso(ahora: Date = new Date()): string {
  const dosDigitos = (numero: number) => String(numero).padStart(2, '0');
  return `${ahora.getFullYear()}-${dosDigitos(ahora.getMonth() + 1)}-${dosDigitos(ahora.getDate())}`;
}

/** El mes de una fecha como `AAAA-MM`, para el campo de mes. */
export const mesDeLaFecha = (fecha: string): string => fecha.slice(0, 7);
