import type { FiltroDelDiferencial } from '../../servicios/diferencial.api';

/** Lo que se elige en el reporte: el mes (`AAAA-MM`) y una moneda; vacía es «todas». */
export interface FiltrosDelDiferencial {
  mes: string;
  moneda: string;
}

const MESES = [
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
const FORMATO_DEL_MES = /^(\d{4})-(0[1-9]|1[0-2])$/;

/** Al abrir: el mes en curso y todas las monedas. */
export function filtrosPorOmision(hoy: Date = new Date()): FiltrosDelDiferencial {
  const mes = String(hoy.getMonth() + 1).padStart(2, '0');
  return { mes: `${hoy.getFullYear()}-${mes}`, moneda: '' };
}

/** Qué corregir si el mes no sirve (con mensaje que dice cómo); si sirve, `undefined`. */
export function errorDelFiltro({ mes }: FiltrosDelDiferencial): string | undefined {
  return FORMATO_DEL_MES.test(mes) ? undefined : 'Elija el mes que quiere revisar.';
}

/** «mayo de 2026» a partir de `2026-05`; si no es un mes válido, el texto tal cual. */
export function nombreDelMes(mes: string): string {
  const partes = FORMATO_DEL_MES.exec(mes);
  if (!partes) return mes;
  return `${MESES[Number(partes[2]) - 1]} de ${partes[1]}`;
}

/** Lo que se manda al servidor y al Excel: sin moneda si se piden todas. */
export const filtroDeLaConsulta = ({ mes, moneda }: FiltrosDelDiferencial): FiltroDelDiferencial =>
  moneda ? { mes, moneda } : { mes };
