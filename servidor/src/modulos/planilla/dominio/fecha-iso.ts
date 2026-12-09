const FORMA_DE_FECHA = /^(\d{4})-(\d{2})-(\d{2})$/;

/** ¿Es una fecha real del calendario en formato `AAAA-MM-DD`? (el 31 de abril o el 30 de febrero no lo son). */
export function esFechaIso(texto: string): boolean {
  const partes = FORMA_DE_FECHA.exec(texto);
  if (!partes) return false;
  const [anio, mes, dia] = [Number(partes[1]), Number(partes[2]), Number(partes[3])];
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}
