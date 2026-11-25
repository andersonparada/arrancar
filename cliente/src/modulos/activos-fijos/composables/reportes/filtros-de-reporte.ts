import type { Consulta } from '@/modulos/core/servicios/cliente-http';
import { rangoDelAnioHasta, rangoInicialDeMeses } from './meses';
import type { CampoDeFiltro, DefinicionDeReporte, FiltrosDeReporte } from './tipos-de-reporte';

/** Lo que hace falta saber para proponer los filtros al abrir: los meses cerrados y la fecha de hoy. */
export interface ContextoDeFiltros {
  meses: string[];
  /** `aaaa-mm-dd`, en la zona horaria de la empresa. */
  hoy: string;
}

function valorInicial(campo: CampoDeFiltro, contexto: ContextoDeFiltros): string {
  if (campo.tipo === 'mes') return rangoInicialDeMeses(contexto.meses)[campo.clave as 'desde' | 'hasta'];
  if (campo.tipo === 'fecha') return rangoDelAnioHasta(contexto.hoy)[campo.clave as 'desde' | 'hasta'];
  if (campo.clave === 'anio') return contexto.hoy.slice(0, 4);
  return '';
}

/** Con qué filtros se abre un reporte: lo más útil sin pedir nada (el año en curso, hasta el último cierre). */
export function filtrosIniciales(definicion: DefinicionDeReporte, contexto: ContextoDeFiltros): FiltrosDeReporte {
  return Object.fromEntries(definicion.campos.map((campo) => [campo.clave, valorInicial(campo, contexto)]));
}

/** Lo que se manda al servidor: solo los filtros que el usuario llenó. */
export function consultaDeFiltros(filtros: FiltrosDeReporte): Consulta {
  return Object.fromEntries(Object.entries(filtros).filter(([, valor]) => valor.trim() !== ''));
}

/** Un mensaje que dice cómo corregir los filtros, o `undefined` si el reporte se puede pedir. */
export function errorDeFiltros(definicion: DefinicionDeReporte, filtros: FiltrosDeReporte): string | undefined {
  const faltante = definicion.campos.find((campo) => campo.requerido && !filtros[campo.clave]);
  if (faltante) return `Elija ${faltante.etiqueta.toLowerCase()} para ver el reporte.`;
  const { desde, hasta } = filtros;
  if (desde && hasta && desde > hasta)
    return 'El inicio no puede ser posterior al final: cambie una de las dos fechas.';
  return undefined;
}

/**
 * Las líneas del filtro para el encabezado impreso («Clase: Vehículos»). El corte y los meses los dice el reporte
 * mismo, porque el servidor decide cuál usó; `texto` convierte el valor (un id) en lo que se lee.
 */
export function resumenDeFiltros(
  definicion: DefinicionDeReporte,
  filtros: FiltrosDeReporte,
  texto: (campo: CampoDeFiltro, valor: string) => string,
): string[] {
  return definicion.campos
    .filter((campo) => campo.tipo !== 'corte' && campo.tipo !== 'mes' && filtros[campo.clave])
    .map((campo) => `${campo.etiqueta}: ${texto(campo, filtros[campo.clave] ?? '')}`);
}
