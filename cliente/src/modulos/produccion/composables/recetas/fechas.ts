/** Hoy en el equipo, como AAAA-MM-DD. */
export function hoyEnIso(ahora: Date = new Date()): string {
  const dos = (numero: number) => String(numero).padStart(2, '0');
  return `${ahora.getFullYear()}-${dos(ahora.getMonth() + 1)}-${dos(ahora.getDate())}`;
}

function diaSiguiente(fecha: string): string {
  const [anio = 0, mes = 1, dia = 1] = fecha.split('-').map(Number);
  return hoyEnIso(new Date(anio, mes - 1, dia + 1));
}

/**
 * Desde cuándo puede regir un borrador: hoy, o el día siguiente a la última versión publicada si esa rige desde hoy o
 * después (el servidor pide que sea posterior). `anterior` es esa fecha cuando por ella no puede ser hoy.
 */
export function desdeCuandoPuede(
  versiones: { estado: string; vigenteDesde: string | null }[],
  hoy: string = hoyEnIso(),
): { fecha: string; anterior: string | null } {
  const publicadas = versiones.flatMap((v) => (v.estado === 'publicada' && v.vigenteDesde ? [v.vigenteDesde] : []));
  const ultima = publicadas.sort().at(-1);
  if (!ultima || ultima < hoy) return { fecha: hoy, anterior: null };
  return { fecha: diaSiguiente(ultima), anterior: ultima };
}
