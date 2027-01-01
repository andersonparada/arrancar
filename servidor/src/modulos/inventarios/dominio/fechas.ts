const DIA_EN_MILISEGUNDOS = 24 * 60 * 60 * 1000;

/** El día anterior a `fecha` (`aaaa-mm-dd`), sin depender de la zona horaria. */
export function diaAnterior(fecha: string): string {
  const dia = new Date(`${fecha}T00:00:00Z`).getTime() - DIA_EN_MILISEGUNDOS;
  return new Date(dia).toISOString().slice(0, 10);
}

/** La fecha que resulta de sumar (o, en negativo, restar) días a otra. */
export function sumarDias(fecha: string, dias: number): string {
  const resultado = new Date(`${fecha}T00:00:00Z`);
  resultado.setUTCDate(resultado.getUTCDate() + dias);
  return resultado.toISOString().slice(0, 10);
}

/** Los días que van de `desde` a `hasta`. */
export const diasEntre = (desde: string, hasta: string): number =>
  Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / DIA_EN_MILISEGUNDOS);

/** `aaaa-mm-dd` como se lee en Guatemala: `dd/mm/aaaa`. */
export const fechaLegible = (fecha: string): string => fecha.split('-').reverse().join('/');

/**
 * La misma fecha `meses` después, o el último día de ese mes si no existe: `2026-01-31` + 1 → `2026-02-28`. No es
 * `sumarMeses` del cierre, que lleva al día 1.
 */
export function sumarMesesConElDia(fecha: string, meses: number): string {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const ultimo = new Date(Date.UTC(anio, mes + meses, 0));
  ultimo.setUTCDate(Math.min(dia, ultimo.getUTCDate()));
  return ultimo.toISOString().slice(0, 10);
}
