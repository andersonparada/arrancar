import type { ResultadoDeReproceso } from '../../servicios/hechos.api';
import { rotular } from './filtros-de-reporte';

/** Los nombres que no se leen bien a partir de la clave del evento. */
const NOMBRES: Partial<Record<string, string>> = {
  'activos-fijos.linea_descartada': 'Activos fijos · línea descartada',
  'activos-fijos.linea_devuelta': 'Activos fijos · línea devuelta',
  'activos-fijos.concepto_de_gasto_completado': 'Activos fijos · concepto de gasto completado',
};

/** Las claves de módulo que no se leen como las ve el usuario. */
const MODULOS: Partial<Record<string, string>> = { 'cuentas-por-cobrar': 'Ventas' };

const nombreSegunLaClave = (nombre: string): string => {
  const [modulo = '', ...hecho] = nombre.split('.');
  const conocido = MODULOS[modulo];
  if (!conocido) return rotular(nombre.replaceAll('.', ' · '));
  return `${conocido} · ${rotular(hecho.join('_')).toLowerCase()}`;
};

export const nombreDelHecho = (nombre: string): string => NOMBRES[nombre] ?? nombreSegunLaClave(nombre);

/** Dónde se corrige un error: la pantalla del módulo que tiene el dato que falta. */
export interface ArregloDeHecho {
  ruta: string;
  permiso: string;
  texto: string;
}

const ARREGLOS: Partial<Record<string, ArregloDeHecho>> = {
  concepto_de_gasto_pendiente: {
    ruta: 'activos-fijos.por-capitalizar',
    permiso: 'activos-fijos.bandeja.ver',
    texto: 'Completar en «Por capitalizar»',
  },
  falta_enlace: {
    ruta: 'contabilidad.enlaces',
    permiso: 'contabilidad.enlaces.ver',
    texto: 'Enlazar en «Enlaces contables»',
  },
};

export const arregloDelHecho = (codigo: string | null | undefined): ArregloDeHecho | null =>
  (codigo ? ARREGLOS[codigo] : null) ?? null;

const cuantos = (cantidad: number, uno: string, varios: string) => `${cantidad} ${cantidad === 1 ? uno : varios}`;

/** Cuántos entraron a la contabilidad y cuántos siguen con error; lo demás solo se menciona si pasó. */
export function resumenDeReproceso(r: ResultadoDeReproceso): string {
  if (r.revisados === 0) return 'No entró nada nuevo. Si algo sigue en la lista, su motivo dice qué le falta.';
  const partes = [
    cuantos(r.contabilizados, 'entró a la contabilidad', 'entraron a la contabilidad'),
    cuantos(r.conError, 'sigue con error', 'siguen con error'),
    ...(r.sinPartida ? [cuantos(r.sinPartida, 'no lleva partida', 'no llevan partida')] : []),
    ...(r.anterioresAlInicio
      ? [cuantos(r.anterioresAlInicio, 'es anterior al inicio', 'son anteriores al inicio')]
      : []),
  ];
  return `${new Intl.ListFormat('es').format(partes)}.`;
}
