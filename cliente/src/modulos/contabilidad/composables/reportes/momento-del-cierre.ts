/** El balance de comprobación de un año cerrado, antes o después de su partida de cierre. */

export interface ReporteConMomento {
  hasta: string;
  ejercicioCerrado: boolean;
  antesDelCierre: boolean;
}

/** Lo que se manda al servidor en `antesDelCierre`; vacío es «después», que es lo normal. */
export const MOMENTOS_DEL_CIERRE = [
  { valor: '', texto: 'Después del cierre' },
  { valor: 'true', texto: 'Antes del cierre' },
];

/** Para el encabezado de papel: nada si el año no está cerrado. */
export function momentoDe(reporte: ReporteConMomento | null): string {
  if (!reporte?.ejercicioCerrado) return '';
  return reporte.antesDelCierre ? 'Antes del cierre' : 'Después del cierre';
}

export function explicacionDelMomento({ hasta, antesDelCierre }: ReporteConMomento): string {
  const cerrado = `El año ${hasta.slice(0, 4)} está cerrado.`;
  if (antesDelCierre) return `${cerrado} Estas cifras son antes del cierre: se ven las ventas y los gastos del año.`;
  return (
    `${cerrado} Estas cifras son después del cierre: las ventas y los gastos ya quedaron en cero. Para verlos, elija ` +
    '«Antes del cierre» en Momento y pulse «Ver reporte».'
  );
}

/** Con qué abre el balance cuando otra pantalla lo pide con un corte (`AAAA-MM-DD`) y, si quiere, antes del cierre. */
export function corteDesdeLaDireccion(consulta: Record<string, unknown>) {
  const { hasta, antesDelCierre } = consulta;
  if (typeof hasta !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(hasta)) return null;
  return { hasta, antesDelCierre: antesDelCierre === 'true' ? 'true' : '' };
}
