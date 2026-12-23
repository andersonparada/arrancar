import { PeriodoDeAplicacionInvalido } from './errores-de-retenciones.js';
import type { ReglasDelMes } from './mes-de-aplicacion.js';
import {
  exigirNoAntesDeLaFactura,
  mesesPosibles,
  periodoEscogido,
  type MesesPosibles,
} from './periodo-de-aplicacion.js';
import type { RetencionRecibida } from './retencion-recibida.js';

export const ELECCIONES_DE_MES = ['factura', 'constancia', 'otro'] as const;
export type EleccionDeMes = (typeof ELECCIONES_DE_MES)[number];

/** Lo que el usuario pidió al amparar; sin nada, vale la regla. */
export interface PeriodoEscogidoPorElUsuario {
  mes?: EleccionDeMes | null | undefined;
  periodo?: string | null | undefined;
  motivo?: string | null | undefined;
}

export interface DestinoDeUnaRetencion {
  retencion: RetencionRecibida;
  meses: MesesPosibles;
  /** El mes en que quedaría, como su primer día. */
  periodo: string;
}

/**
 * La elección ya coherente: con una fecha y sin decir cuál, es «otro»; la fecha solo acompaña a «otro».
 * @throws PeriodoDeAplicacionInvalido
 */
export function eleccionDe({ mes, periodo }: PeriodoEscogidoPorElUsuario): EleccionDeMes | null {
  const eleccion = mes ?? (periodo ? 'otro' : null);
  if (eleccion === 'otro' && !periodo) throw new PeriodoDeAplicacionInvalido('Escoja el mes en que la restará.');
  if (eleccion !== 'otro' && periodo) {
    throw new PeriodoDeAplicacionInvalido('El mes escrito solo vale al escoger «otro mes».');
  }
  return eleccion;
}

function periodoElegido(eleccion: EleccionDeMes | null, meses: MesesPosibles, otro: string | null): string {
  if (eleccion === null) return meses.deLaRegla;
  if (eleccion === 'constancia') return meses.deLaConstancia;
  if (eleccion === 'otro') return otro!;
  if (meses.deLaFactura === null) {
    throw new PeriodoDeAplicacionInvalido('Esa retención no tiene factura de la cual tomar el mes.');
  }
  return meses.deLaFactura;
}

/**
 * El destino de cada retención de IVA según la elección.
 * @throws PeriodoDeAplicacionInvalido (antes del mes de la factura, elección incoherente).
 */
export function destinosDeIva(
  retenciones: readonly RetencionRecibida[],
  constancia: { fecha: string; escogido: PeriodoEscogidoPorElUsuario },
  reglas: ReglasDelMes,
): DestinoDeUnaRetencion[] {
  const eleccion = eleccionDe(constancia.escogido);
  const otro = eleccion === 'otro' ? periodoEscogido(constancia.escogido.periodo!) : null;
  return retenciones.map((retencion) => {
    const meses = mesesPosibles(retencion, constancia.fecha, reglas);
    const periodo = periodoElegido(eleccion, meses, otro);
    exigirNoAntesDeLaFactura(retencion, periodo);
    return { retencion, meses, periodo };
  });
}

/**
 * El ISR se queda en el mes que tiene: no se escoge al amparar.
 * @throws PeriodoDeAplicacionInvalido
 */
export function exigirSinEleccionEnElIsr(escogido: PeriodoEscogidoPorElUsuario): void {
  if (!escogido.mes && !escogido.periodo) return;
  throw new PeriodoDeAplicacionInvalido(
    'El ISR se queda en el mes de su factura; si hace falta, use «Cambiar período».',
  );
}
