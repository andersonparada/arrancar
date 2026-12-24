import type { DefinicionModuloCliente, EntradaMenu } from '../tipos';
import { construirMenu, gruposPermitidos, type FiltroMenu, type GrupoVisible } from './construir-menu';

/** Tarjetas como máximo en «Lo de todos los días»; con este número de pantallas o menos, salen todas. */
export const MAXIMO_DE_TARJETAS = 10;
const DESTACADAS_POR_MODULO = 2;
const SIN_ORDEN = 5000;

export interface Acceso {
  entrada: EntradaMenu;
  /** Nombre del módulo: distingue dos pantallas que se llaman igual. */
  modulo: string;
}

export interface AccesosDeInicio {
  tarjetas: Acceso[];
  /** Los módulos con todas sus pantallas; vacío cuando ya salen todas como tarjetas. */
  bloques: GrupoVisible[];
}

const entradasDe = (grupo: GrupoVisible): EntradaMenu[] => grupo.secciones.flatMap((seccion) => seccion.entradas);

const accesosDe = (grupo: GrupoVisible, entradas = entradasDe(grupo)): Acceso[] =>
  entradas.map((entrada) => ({ entrada, modulo: grupo.titulo }));

function prioridad(entrada: EntradaMenu, filtro: FiltroMenu): number | false {
  const { destacada = false } = entrada;
  return typeof destacada === 'function' ? destacada(filtro) : destacada;
}

/** Las pantallas principales que la persona ve de un módulo, en su orden. */
function destacadasDe(grupo: GrupoVisible, filtro: FiltroMenu): Acceso[] {
  const principales = entradasDe(grupo)
    .map((entrada) => ({ entrada, turno: prioridad(entrada, filtro) }))
    .filter((x): x is { entrada: EntradaMenu; turno: number } => x.turno !== false)
    .sort((a, b) => a.turno - b.turno)
    .slice(0, DESTACADAS_POR_MODULO);
  return accesosDe(
    grupo,
    principales.map((x) => x.entrada),
  );
}

/** Primero una de cada módulo y después la segunda, para que ninguno acapare; se muestran juntas por módulo. */
function repartirTarjetas(porModulo: Acceso[][]): Acceso[] {
  const porTurnos = Array.from({ length: DESTACADAS_POR_MODULO }, (_, turno) =>
    porModulo.flatMap((accesos) => accesos.slice(turno, turno + 1)),
  ).flat();
  const elegidas = new Set(porTurnos.slice(0, MAXIMO_DE_TARJETAS));
  return porModulo.flat().filter((acceso) => elegidas.has(acceso));
}

/**
 * Lo que Inicio ofrece a la persona (mismos permisos, módulos y funciones que el menú). Las destacadas se miran
 * antes de quitar las repetidas: la pantalla que dos módulos comparten cuenta para el que la marca.
 */
export function accesosDeInicio(modulos: readonly DefinicionModuloCliente[], filtro: FiltroMenu): AccesosDeInicio {
  const menu = construirMenu(modulos, filtro);
  const todas = menu.flatMap((grupo) => accesosDe(grupo));
  if (todas.length <= MAXIMO_DE_TARJETAS) return { tarjetas: todas, bloques: [] };
  const porTurno = gruposPermitidos(modulos, filtro).sort(
    (a, b) => (a.ordenEnInicio ?? SIN_ORDEN) - (b.ordenEnInicio ?? SIN_ORDEN),
  );
  return { tarjetas: repartirTarjetas(porTurno.map((grupo) => destacadasDe(grupo, filtro))), bloques: menu };
}
