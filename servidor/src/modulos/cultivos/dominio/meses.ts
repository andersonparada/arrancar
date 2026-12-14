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

/** El último día del mes de la fecha: `2026-02-10` es `2026-02-28`. */
export function ultimoDiaDelMes(fecha: string): string {
  const siguiente = new Date(`${desplazarMes(fecha, 1)}T00:00:00Z`);
  siguiente.setUTCDate(0);
  return siguiente.toISOString().slice(0, 10);
}

/** Los días del mes de la fecha (28 a 31). */
export function diasDelMes(fecha: string): number {
  return Number(ultimoDiaDelMes(fecha).slice(8, 10));
}

const dia = (fecha: string): number => Date.parse(`${fecha}T00:00:00Z`) / 86_400_000;

/**
 * Los días del mes (`AAAA-MM-01`) en que algo estuvo vigente, contando el primero y el último; `hasta` nulo es «sigue».
 * Es cero si no se cruza con el mes.
 */
export function diasEnElMes(mes: string, vigencia: { desde: string; hasta: string | null }): number {
  const inicio = vigencia.desde > mes ? vigencia.desde : mes;
  const finDelMes = ultimoDiaDelMes(mes);
  const fin = vigencia.hasta !== null && vigencia.hasta < finDelMes ? vigencia.hasta : finDelMes;
  return inicio > fin ? 0 : dia(fin) - dia(inicio) + 1;
}
