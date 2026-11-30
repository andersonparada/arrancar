import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ConciliacionResumen, EstadoDeConciliacion } from '../../servicios/conciliaciones.api';

const NOMBRE_DEL_MES = [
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

export const TEXTO_DEL_ESTADO: Record<EstadoDeConciliacion, string> = {
  en_proceso: 'En proceso',
  elaborada: 'Elaborada',
  autorizada: 'Autorizada',
};

/** Lo que hace falta para rotular el período: el mes y, en una tarjeta, su fecha de corte. */
interface PeriodoRotulable {
  anio: number;
  mes: number;
  hasta?: string;
  /** Una tarjeta se concilia por corte: lo trae el resumen (`corteId`) o el documento (`corte`). */
  corteId?: string | null;
  corte?: unknown;
}

/** El periodo legible de una conciliación: "Enero 2026", o "Corte al 15/01/2026" si es el de una tarjeta. */
export function periodoDeConciliacion(registro: PeriodoRotulable): string {
  if ((registro.corteId || registro.corte) && registro.hasta) return `Corte al ${formatearFecha(registro.hasta)}`;
  const nombre = NOMBRE_DEL_MES[registro.mes - 1] ?? String(registro.mes);
  return `${nombre.charAt(0).toUpperCase()}${nombre.slice(1)} ${registro.anio}`;
}

/** El título de la pantalla de conciliar: «Conciliar Enero 2026» o «Conciliar el corte del 15/01/2026». */
export function tituloDeConciliar(registro: PeriodoRotulable): string {
  if ((registro.corteId || registro.corte) && registro.hasta) {
    return `Conciliar el corte del ${formatearFecha(registro.hasta)}`;
  }
  return `Conciliar ${periodoDeConciliacion(registro)}`;
}

/** Lo que muestra la tarjeta de una conciliación en la lista de la cuenta. */
export function detallesDeConciliacion(registro: ConciliacionResumen): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [];
  if (registro.elaboradaEn) detalles.push({ etiqueta: 'Elaborada', valor: formatearFecha(registro.elaboradaEn) });
  if (registro.autorizadaEn) detalles.push({ etiqueta: 'Autorizada', valor: formatearFecha(registro.autorizadaEn) });
  return detalles;
}
