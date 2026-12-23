import { VencimientoInvalido } from './errores.js';

const UN_DIA_EN_MS = 24 * 60 * 60 * 1000;

/** La fecha `AAAA-MM-DD` que cae `dias` después. */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(new Date(`${fecha}T00:00:00Z`).getTime() + dias * UN_DIA_EN_MS).toISOString().slice(0, 10);
}

/** Días de calendario de `desde` a `hasta`; negativos si `hasta` es anterior. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(hasta) - Date.parse(desde)) / UN_DIA_EN_MS);
}

/** La fecha `AAAA-MM-DD` que cae `meses` después; si ese mes no tiene el día, el último de ese mes (31-ene → 28-feb). */
export function sumarMeses(fecha: string, meses: number): string {
  const [anio, mes, dia] = fecha.split('-').map(Number) as [number, number, number];
  const destino = new Date(Date.UTC(anio, mes - 1 + meses, 1));
  const ultimoDia = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0)).getUTCDate();
  destino.setUTCDate(Math.min(dia, ultimoDia));
  return destino.toISOString().slice(0, 10);
}

/** Lo que decide cuándo vence un cargo. */
export interface DatosDelPlazo {
  fechaEmision: string;
  /** Los días de crédito del cliente en la empresa; `null` usa el plazo por omisión y `0` es contado. */
  diasDeCredito: number | null;
  mesesPorOmision: number;
}

/** El vencimiento de un cargo: la emisión más los días del cliente o, sin ellos, los meses por omisión. */
export function proponerVencimiento({ fechaEmision, diasDeCredito, mesesPorOmision }: DatosDelPlazo): string {
  if (diasDeCredito !== null) return sumarDias(fechaEmision, diasDeCredito);
  return sumarMeses(fechaEmision, mesesPorOmision);
}

/** @throws VencimientoInvalido si el vencimiento cae antes de la emisión. */
export function exigirVencimientoValido(fechaEmision: string, vencimiento: string): void {
  if (vencimiento < fechaEmision) {
    throw new VencimientoInvalido('El vencimiento no puede ser anterior a la fecha de emisión del documento.');
  }
}
