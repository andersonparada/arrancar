import type { OpcionDeFiltro } from './tipos-de-reporte';

const NOMBRES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

/** `2026-09-01` → «septiembre de 2026» (sin pasar por fechas del navegador, que corren días por la zona horaria). */
export function nombreDeMes(periodo: string): string {
  const [anio, mes] = periodo.split('-');
  const nombre = NOMBRES[Number(mes) - 1];
  return nombre ? `${nombre} de ${anio}` : periodo;
}

/** Los meses cerrados, del más reciente al más antiguo, como opciones de un selector. */
export function opcionesDeMeses(periodos: string[]): OpcionDeFiltro[] {
  return [...periodos]
    .sort()
    .reverse()
    .map((periodo) => ({ valor: periodo, texto: nombreDeMes(periodo) }));
}

/** De enero (o del primer mes cerrado del año) al último mes cerrado: lo que casi siempre se quiere ver. */
export function rangoInicialDeMeses(periodos: string[]): { desde: string; hasta: string } {
  const ordenados = [...periodos].sort();
  const hasta = ordenados.at(-1);
  if (!hasta) return { desde: '', hasta: '' };
  const anio = hasta.slice(0, 4);
  return { desde: ordenados.find((periodo) => periodo.startsWith(anio)) ?? hasta, hasta };
}

/** Del primero de enero a hoy (`aaaa-mm-dd`): el período de los movimientos. */
export function rangoDelAnioHasta(hoy: string): { desde: string; hasta: string } {
  return { desde: `${hoy.slice(0, 4)}-01-01`, hasta: hoy };
}
