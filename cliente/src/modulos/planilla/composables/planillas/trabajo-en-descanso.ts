import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Novedad } from '../../servicios/novedades.api';
import type { LineaDeRecibo, Recibo } from '../../servicios/planillas.api';

/** El concepto de sistema con que se pagan las horas trabajadas en descanso o asueto. */
const CODIGO_EN_DESCANSO = 'TRAB_DESCANSO';

/** Una línea de recibo de trabajo en descanso o asueto, con lo que hace falta para revisarla antes de aprobar. */
export interface TrabajoEnDescanso {
  lineaId: string;
  persona: string;
  /** Nula si quien mira no puede ver las novedades. */
  fecha: string | null;
  horas: string;
  /** El precio de la hora sin recargo. */
  hora: string | null;
  /** Nulo en una línea ajustada a mano: la cuenta ya no sale del precio. */
  recargo: number | null;
  total: string | null;
}

const centavos = (quetzales: number) => Math.round(quetzales * 100);

/** Lo que la línea paga por encima de las horas a su precio: sale de lo que calculó el servidor. */
function recargoDe({ valor, cantidad, monto, motivoDeAjuste }: LineaDeRecibo): number | null {
  if (valor === null || cantidad === null || monto === null || motivoDeAjuste) return null;
  return (centavos(Number(monto)) - centavos(Number(valor) * Number(cantidad))) / 100;
}

/** El trabajo en descanso o asueto de los recibos calculados, por fecha y por nombre. */
export function trabajosEnDescanso(recibos: readonly Recibo[], novedades: readonly Novedad[]): TrabajoEnDescanso[] {
  const fechas = new Map(novedades.map((n) => [n.id, n.fecha]));
  const lista = recibos.flatMap((recibo) =>
    recibo.lineas
      .filter((linea) => linea.codigo === CODIGO_EN_DESCANSO)
      .map((linea) => ({
        lineaId: linea.id,
        persona: recibo.nombreDelTrabajador,
        fecha: fechas.get(linea.novedadId ?? '') ?? null,
        horas: linea.cantidad ?? '0',
        hora: linea.valor,
        recargo: recargoDe(linea),
        total: linea.monto,
      })),
  );
  return lista.sort((a, b) => (a.fecha ?? '').localeCompare(b.fecha ?? '') || a.persona.localeCompare(b.persona, 'es'));
}

/** «8 h a Q16.25 la hora · incluye Q65.00 de recargo»; sin montos, solo las horas. */
export function cuentaDelDescanso({ horas, hora, recargo }: TrabajoEnDescanso): string {
  const cuanto = `${Number(horas)} h`;
  if (hora === null) return cuanto;
  const conPrecio = `${cuanto} a ${formatearMonto(hora)} la hora`;
  return recargo === null ? conPrecio : `${conPrecio} · incluye ${formatearMonto(recargo)} de recargo`;
}

/** La explicación de cada línea de recibo con recargo, por su id. */
export function detallesDelDescanso(trabajos: readonly TrabajoEnDescanso[]): Record<string, string> {
  return Object.fromEntries(
    trabajos.map((t) => {
      const cuando = t.fecha ? ` · trabajado el ${formatearFecha(t.fecha)}` : '';
      return [t.lineaId, `${cuentaDelDescanso(t)}${cuando}`];
    }),
  );
}

/** La suma de lo que se paga y de su recargo; nula la que no se sabe de todas las líneas. */
export function totalesDelDescanso(trabajos: readonly TrabajoEnDescanso[]) {
  const sumar = (cifras: (number | string | null)[]) =>
    cifras.some((c) => c === null) ? null : cifras.reduce<number>((s, c) => s + centavos(Number(c)), 0) / 100;
  return { total: sumar(trabajos.map((t) => t.total)), recargo: sumar(trabajos.map((t) => t.recargo)) };
}
