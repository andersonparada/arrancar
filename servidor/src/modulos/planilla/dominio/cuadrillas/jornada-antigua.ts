const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Si la jornada ya tiene los días de atraso desde los que la empresa quiere que se avise, inclusive; sin cifra, nunca. */
export function esJornadaAntigua(fecha: string, hoy: string, dias: number | null): boolean {
  return dias !== null && (Date.parse(hoy) - Date.parse(fecha)) / MILISEGUNDOS_POR_DIA >= dias;
}

export const AVISO_DE_JORNADA_ANTIGUA = {
  codigo: 'jornada_antigua',
  mensaje:
    'Ya pasaron varios días desde esta jornada: revise que la fecha esté bien y, si falta pagarla, no la deje para después.',
};
