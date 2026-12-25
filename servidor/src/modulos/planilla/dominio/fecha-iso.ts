const FORMA_DE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** ¿Es una fecha real del calendario en formato `AAAA-MM-DD`? (el 31 de abril o el 30 de febrero no lo son). */
export function esFechaIso(texto: string): boolean {
  const partes = FORMA_DE_FECHA.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** El día anterior (`2026-03-01` da `2026-02-28`), sin pasar por la zona horaria del servidor. */
export function diaAnterior(fecha: string): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia - 1)).toISOString().slice(0, 10);
}

/** La fecha como se lee en un mensaje: `2026-03-02` es `02/03/2026`. */
export function formatearDiaMesAnio(fecha: string): string {
  return fecha.split('-').reverse().join('/');
}
