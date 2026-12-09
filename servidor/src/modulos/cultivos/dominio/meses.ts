/** Los meses completos entre dos fechas `AAAA-MM-DD`, por año y mes (`2026-05-20` a `2027-02-01` son 9). */
export function mesesEntre(desde: string, hasta: string): number {
  const mesesDesdeElAnioCero = (fecha: string) => Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7)) - 1;
  return mesesDesdeElAnioCero(hasta) - mesesDesdeElAnioCero(desde);
}

/** El primer día del mes que queda `meses` después (o antes, si es negativo) del mes de la fecha: `AAAA-MM-01`. */
export function desplazarMes(fecha: string, meses: number): string {
  const total = Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7)) - 1 + meses;
  const anio = Math.floor(total / 12);
  const mes = (total % 12) + 1;
  return `${String(anio).padStart(4, '0')}-${String(mes).padStart(2, '0')}-01`;
}
