const MILISEGUNDOS_POR_DIA = 86_400_000;

const aMilisegundos = (fecha: string) => Date.parse(`${fecha}T00:00:00Z`);

/** Días completos entre dos fechas `AAAA-MM-DD` (negativo si `hasta` es anterior). */
export const diasEntre = (desde: string, hasta: string): number =>
  Math.round((aMilisegundos(hasta) - aMilisegundos(desde)) / MILISEGUNDOS_POR_DIA);

/** Meses cumplidos entre el nacimiento y `hoy` (un animal nacido el 31 cumple el mes el último día del siguiente). */
export function mesesCumplidos(nacimiento: string, hoy: string): number {
  const [anioN, mesN, diaN] = nacimiento.split('-').map(Number) as [number, number, number];
  const [anioH, mesH, diaH] = hoy.split('-').map(Number) as [number, number, number];
  const meses = (anioH - anioN) * 12 + (mesH - mesN);
  const ultimoDiaDeHoy = new Date(Date.UTC(anioH, mesH, 0)).getUTCDate();
  const cumpleElMes = diaH >= Math.min(diaN, ultimoDiaDeHoy);
  return cumpleElMes ? meses : meses - 1;
}

/** La fecha `meses` meses antes (negativo) o después; si el día no existe en ese mes, el último de ese mes. */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const destino = new Date(Date.UTC(anio, mes - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
  destino.setUTCDate(Math.min(dia, ultimoDia));
  return destino.toISOString().slice(0, 10);
}

/** La fecha `dias` días después (o antes, si es negativo). */
export const sumarDias = (fecha: string, dias: number): string =>
  new Date(aMilisegundos(fecha) + dias * MILISEGUNDOS_POR_DIA).toISOString().slice(0, 10);
