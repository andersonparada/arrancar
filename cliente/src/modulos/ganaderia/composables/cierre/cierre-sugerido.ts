/** La fecha de hoy como `AAAA-MM-DD` en la hora del equipo. */
export function fechaDeHoy(ahora: Date = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

/**
 * La fecha de cierre que conviene proponer: el último 30-06 o 31-12 que ya pasó (desde el día siguiente) y que es
 * posterior al cierre vigente. Es solo una sugerencia: el servidor decide si el cierre procede.
 * @returns `null` si el último corte ya está cerrado o es anterior al inicio de la empresa (no hay qué cerrar).
 */
export function cierreSugerido(hoy: string, cerradoHasta: string | null, fechaDeInicio?: string | null): string | null {
  const anio = Number(hoy.slice(0, 4));
  const cortes = [`${anio}-12-31`, `${anio}-06-30`, `${anio - 1}-12-31`];
  const ultimo = cortes.find((corte) => corte < hoy);
  if (!ultimo || (fechaDeInicio && ultimo < fechaDeInicio)) return null;
  return cerradoHasta && cerradoHasta >= ultimo ? null : ultimo;
}
