/** Aritmética de fechas `AAAA-MM-DD` para los intereses; en UTC, así no la mueve el horario. */

const UN_DIA = 86_400_000;
const enUtc = (fecha: string): number => Date.parse(`${fecha}T00:00:00Z`);
const aTexto = (milisegundos: number): string => new Date(milisegundos).toISOString().slice(0, 10);

export const sumarDias = (fecha: string, dias: number): string => aTexto(enUtc(fecha) + dias * UN_DIA);

/** Días calendario de `desde` a `hasta`; negativo si `hasta` es anterior. */
export const diasEntre = (desde: string, hasta: string): number => Math.round((enUtc(hasta) - enUtc(desde)) / UN_DIA);

/** El mismo día `meses` después; si ese mes no lo tiene, su último día. */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const ultimo = new Date(Date.UTC(anio, mes - 1 + meses + 1, 0)).getUTCDate();
  return aTexto(Date.UTC(anio, mes - 1 + meses, Math.min(dia, ultimo)));
}
