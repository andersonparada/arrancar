import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { CausaDeBaja } from '../../servicios/bajas.api';
import type { DatosDeMuertes } from '../../servicios/cabezas.api';
import { hoyEnIso } from '../animales/edicion-de-animal';
import { nombreDeCategoria } from '../animales/textos-de-animales';
import { cabezasEscritas, textoDeCabezas } from './lotes-por-cabezas';

export interface EdicionDeMuertes {
  fecha: string;
  categoria: string | null;
  muertes: string;
  descartes: string;
  /** El servidor dijo que se pasó el tope: se pide la causa de todo lo que se anota. */
  pideCausa: boolean;
  causa: CausaDeBaja | null;
  detalleDeCausa: string;
}

export const muertesNuevas = (fecha: string, categoria: string | null = null): EdicionDeMuertes => ({
  fecha,
  categoria,
  muertes: '',
  descartes: '',
  pideCausa: false,
  causa: null,
  detalleDeCausa: '',
});

export const CODIGO_PIDE_CAUSA = 'mortalidad_pide_causa';

/**
 * Lo que se dice al pedir la causa antes de guardar, porque ese día no se anota nada sin ella; vacío si no se sabe o si
 * todavía se puede. De otro día que hoy solo se sabe cuando la empresa nunca deja.
 */
export function causaDesdeElInicio(
  sinCausa: { quedanHoy: number; nunca: boolean } | undefined,
  fecha: string,
  hoy: string,
): string {
  if (sinCausa?.nunca) return 'En este lote toda muerte o descarte lleva su causa: diga de qué murieron.';
  if (sinCausa?.quedanHoy === 0 && fecha === hoy)
    return 'Hoy ya no se anota ninguna muerte sin causa en este lote: diga de qué murieron.';
  return '';
}

function erroresDeCantidades({ muertes, descartes }: EdicionDeMuertes): Record<string, string> {
  const errores: Record<string, string> = {};
  const [m, d] = [cabezasEscritas(muertes), cabezasEscritas(descartes)];
  if (m === null) errores.muertes = 'Escriba un número entero, sin puntos ni comas.';
  if (d === null) errores.descartes = 'Escriba un número entero, sin puntos ni comas.';
  if (m === 0 && d === 0) errores.muertes = 'Escriba cuántas murieron o cuántas descartó.';
  return errores;
}

function erroresDeExceso(edicion: EdicionDeMuertes, quedanHoy: number | null): Record<string, string> {
  const escritas = (cabezasEscritas(edicion.muertes) ?? 0) + (cabezasEscritas(edicion.descartes) ?? 0);
  if (quedanHoy === null || edicion.fecha !== hoyEnIso() || escritas <= quedanHoy) return {};
  return { muertes: `Solo hay ${textoDeCabezas(quedanHoy)}: no se pueden anotar ${escritas}.` };
}

/**
 * `quedanHoy` son las cabezas que hoy hay para elegir, si se saben. Solo se compara con lo de hoy: en un día pasado
 * pudo haber más, y eso lo revisa el servidor.
 */
export function erroresDeMuertes(
  edicion: EdicionDeMuertes,
  hayVarias: boolean,
  quedanHoy: number | null = null,
): Record<string, string> {
  const errores = { ...erroresDeExceso(edicion, quedanHoy), ...erroresDeCantidades(edicion) };
  if (!edicion.fecha) errores.fecha = 'Escriba el día.';
  if (hayVarias && !edicion.categoria) errores.categoria = 'Elija de qué categoría son.';
  return edicion.pideCausa ? { ...errores, ...erroresDeCausa(edicion) } : errores;
}

function erroresDeCausa(edicion: EdicionDeMuertes): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.causa && cabezasEscritas(edicion.muertes)) errores.causa = 'Elija de qué murieron.';
  if (edicion.causa === 'otra' && !edicion.detalleDeCausa.trim()) errores.detalleDeCausa = 'Escriba qué pasó.';
  return errores;
}

/** Lo que se manda, sin la clave; los descartes solos con causa van como eutanasia. */
export function datosDeMuertes(edicion: EdicionDeMuertes): Omit<DatosDeMuertes, 'claveDeCaptura'> {
  const causa = edicion.causa ?? (cabezasEscritas(edicion.muertes) ? null : 'eutanasia');
  return {
    fecha: edicion.fecha,
    categoria: edicion.categoria,
    muertes: cabezasEscritas(edicion.muertes) ?? 0,
    descartes: cabezasEscritas(edicion.descartes) ?? 0,
    causa: edicion.pideCausa ? causa : null,
    detalleDeCausa: edicion.pideCausa ? textoONulo(edicion.detalleDeCausa) : null,
  };
}

const cuantos = (cantidad: number, nombre: string): string =>
  cantidad ? `${cantidad} ${nombre}${cantidad === 1 ? '' : 's'}` : '';

/** Lo que va a quedar anotado, para leerlo antes de guardar; vacío si no hay nada escrito. */
export function resumenDeMuertes(edicion: EdicionDeMuertes, lote: string, quedan: number): string {
  const [m, d] = [cabezasEscritas(edicion.muertes) ?? 0, cabezasEscritas(edicion.descartes) ?? 0];
  if (m + d === 0) return '';
  const partes = [cuantos(m, 'muerte'), cuantos(d, 'descarte')];
  const de = edicion.categoria ? ` (${nombreDeCategoria(edicion.categoria)})` : '';
  const resta = quedan - m - d;
  const saldo = resta < 0 ? `Solo hay ${textoDeCabezas(quedan)}.` : `Quedan ${textoDeCabezas(resta)}.`;
  return `${m + d === 1 ? 'Se anota' : 'Se anotan'} ${partes.filter(Boolean).join(' y ')} en ${lote}${de}. ${saldo}`;
}
