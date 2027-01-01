/** Meses como `AAAA-MM-01`: con ellos se arma el presupuesto. */
const posicion = (fecha: string) => Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7)) - 1;

/** Los meses que van de uno a otro (negativo si `hasta` es anterior). */
export const mesesEntre = (desde: string, hasta: string): number => posicion(hasta) - posicion(desde);

/** El primer día del mes que queda `meses` después del de la fecha. */
export function desplazarMes(fecha: string, meses: number): string {
  const total = posicion(fecha) + meses;
  const mes = (total % 12) + 1;
  return `${String(Math.floor(total / 12)).padStart(4, '0')}-${String(mes).padStart(2, '0')}-01`;
}

export const esPrimerDiaDeMes = (fecha: string): boolean => /^\d{4}-(0[1-9]|1[0-2])-01$/.test(fecha);

/** La fecha `AAAA-MM-DD` corrida esos días. */
export function sumarDias(fecha: string, dias: number): string {
  const instante = new Date(`${fecha}T00:00:00Z`);
  instante.setUTCDate(instante.getUTCDate() + dias);
  return instante.toISOString().slice(0, 10);
}
