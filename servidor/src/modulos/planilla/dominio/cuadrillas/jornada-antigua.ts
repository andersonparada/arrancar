const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Si la jornada tiene más días de los que la empresa quiere que se anoten sin avisar; sin cifra, nunca. */
export function esJornadaAntigua(fecha: string, hoy: string, dias: number | null): boolean {
  return dias !== null && (Date.parse(hoy) - Date.parse(fecha)) / MILISEGUNDOS_POR_DIA > dias;
}

export const AVISO_DE_JORNADA_ANTIGUA = {
  codigo: 'jornada_antigua',
  mensaje: 'La jornada es de hace bastante tiempo: revise que la fecha esté bien.',
};
