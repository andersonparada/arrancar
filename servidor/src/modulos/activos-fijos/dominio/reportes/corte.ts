/** El último día (`aaaa-mm-dd`) del mes de un período (`aaaa-mm-01`). */
export function ultimoDiaDelMes(periodo: string): string {
  const anio = Number(periodo.slice(0, 4));
  const mes = Number(periodo.slice(5, 7));
  const dia = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  return `${periodo.slice(0, 8)}${String(dia).padStart(2, '0')}`;
}

/** El período de diciembre del año dado (`aaaa-12-01`). */
export const diciembreDe = (anio: number): string => `${String(anio).padStart(4, '0')}-12-01`;
