import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { ClaveDeReporte, ConsultaDeReporte } from '../../servicios/reportes.api';
import {
  PROBLEMAS_DEL_REPORTE,
  REPORTES_DISPONIBLES,
  VENTANA_DE_REPORTES as textos,
  type ParametroDeReporte,
} from '../../textos-de-reportes';
import { etiquetaDePeriodo, mesDe, opcionesDePeriodo } from '../documentos/filtros-de-documentos';

/** Lo lejos que abarca un reporte por meses, igual que el servidor. */
export const MAXIMO_DE_MESES = 24;

/** Todo lo que el usuario puede escoger; cada reporte usa solo lo suyo. */
export interface ParametrosDelReporte {
  desde: string;
  hasta: string;
  /** `AAAA-MM-DD`. */
  corte: string;
  /** `AAAA`. */
  anio: string;
}

const dosDigitos = (n: number) => String(n).padStart(2, '0');
const diaDe = (fecha: Date) => `${mesDe(fecha)}-${dosDigitos(fecha.getDate())}`;

/** Al abrir: de enero del año en curso al mes en curso, corte hoy y el año en curso. */
export const parametrosPorOmision = (hoy: Date): ParametrosDelReporte => ({
  desde: `${hoy.getFullYear()}-01`,
  hasta: mesDe(hoy),
  corte: diaDe(hoy),
  anio: String(hoy.getFullYear()),
});

const mesesDesdeElAnioCero = (periodo: string): number => {
  const [anio, mes] = periodo.split('-').map(Number);
  return (anio ?? 0) * 12 + (mes ?? 1) - 1;
};

/** Cuántos meses abarca el rango, con los dos extremos incluidos. */
export const mesesDelRango = (parametros: Pick<ParametrosDelReporte, 'desde' | 'hasta'>): number =>
  mesesDesdeElAnioCero(parametros.hasta) - mesesDesdeElAnioCero(parametros.desde) + 1;

const FECHA_COMPLETA = /^\d{4}-\d{2}-\d{2}$/;

function problemaDelRango(parametros: ParametrosDelReporte): string | null {
  const meses = mesesDelRango(parametros);
  if (meses < 1) return PROBLEMAS_DEL_REPORTE.alReves;
  return meses > MAXIMO_DE_MESES ? PROBLEMAS_DEL_REPORTE.muyLargo : null;
}

/** Qué le falta corregir a lo escogido para poder pedirse; `null` si está bien. */
export function problemaDelReporte(parametro: ParametroDeReporte, parametros: ParametrosDelReporte): string | null {
  if (parametro === 'rango') return problemaDelRango(parametros);
  if (parametro === 'corte') return FECHA_COMPLETA.test(parametros.corte) ? null : PROBLEMAS_DEL_REPORTE.corteInvalido;
  return null;
}

/** Lo que se manda al servidor: solo lo que usa el reporte. */
export function consultaDe(parametro: ParametroDeReporte, parametros: ParametrosDelReporte): ConsultaDeReporte {
  if (parametro === 'rango') return { desde: parametros.desde, hasta: parametros.hasta };
  return parametro === 'corte' ? { corte: parametros.corte } : { anio: parametros.anio };
}

/** El parámetro que pide un reporte. */
export const parametroDe = (clave: ClaveDeReporte): ParametroDeReporte =>
  REPORTES_DISPONIBLES.find((reporte) => reporte.clave === clave)?.parametro ?? 'rango';

const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** «Enero de 2026» a partir de `AAAA-MM` o `AAAA-MM-DD`. */
export const etiquetaDelMes = (periodo: string): string => conMayuscula(etiquetaDePeriodo(periodo.slice(0, 7)));

/** «De enero de 2026 a octubre de 2026 (10 meses)». */
export function resumenDelRango(parametros: Pick<ParametrosDelReporte, 'desde' | 'hasta'>): string {
  const meses = mesesDelRango(parametros);
  const cuantos = meses === 1 ? '1 mes' : `${meses} meses`;
  return parametros.desde === parametros.hasta
    ? `${etiquetaDelMes(parametros.desde)} (${cuantos})`
    : `De ${etiquetaDelMes(parametros.desde)} a ${etiquetaDelMes(parametros.hasta)} (${cuantos})`;
}

/** Los meses que se ofrecen en cada selector del rango (el más reciente primero). */
export const opcionesDeMes = (hoy: Date, actual: string): OpcionBuscable<string>[] =>
  opcionesDePeriodo(hoy, actual).filter((opcion) => opcion.valor !== '');

/** Los últimos seis años y el siguiente; el año escogido siempre está. */
export function opcionesDeAnio(hoy: Date, actual: string): OpcionBuscable<string>[] {
  const anios = Array.from({ length: 7 }, (_, indice) => String(hoy.getFullYear() + 1 - indice));
  const todos = anios.includes(actual) ? anios : [...anios, actual];
  return todos.map((anio) => ({ valor: anio, texto: anio }));
}

/** Las líneas del encabezado que sale en papel: lo que se escogió para este reporte. */
export function lineasDeImpresion(clave: ClaveDeReporte, parametros: ParametrosDelReporte): string[] {
  const parametro = parametroDe(clave);
  if (parametro === 'rango') return [resumenDelRango(parametros)];
  if (parametro === 'corte') return [`${textos.corte}: ${formatearFecha(parametros.corte)}`];
  return [`${textos.anio}: ${parametros.anio}`];
}

const SALTOS: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1 };

/** La pestaña a la que lleva una tecla (flechas, Inicio y Fin); `null` si la tecla no mueve. */
export function reporteTrasLaTecla(actual: ClaveDeReporte, tecla: string): ClaveDeReporte | null {
  const total = REPORTES_DISPONIBLES.length;
  const posicion = REPORTES_DISPONIBLES.findIndex((reporte) => reporte.clave === actual);
  const salto = SALTOS[tecla];
  let destino: number | null = null;
  if (salto) destino = (posicion + salto + total) % total;
  else if (tecla === 'Home') destino = 0;
  else if (tecla === 'End') destino = total - 1;
  return destino === null ? null : (REPORTES_DISPONIBLES[destino]?.clave ?? null);
}
