import type { DefinicionModuloCliente, EntradaMenu } from '../tipos';
import { construirMenu, gruposPermitidos, type FiltroMenu, type GrupoVisible } from './construir-menu';

/** Tarjetas como máximo en «Lo de todos los días»; con este número de pantallas o menos, salen todas. */
export const MAXIMO_DE_TARJETAS = 10;
const DESTACADAS_POR_MODULO = 2;
const SIN_ORDEN = 5000;
/** Los módulos del trabajo diario tienen un turno menor que este; los demás solo llenan los lugares que sobren. */
const LIMITE_DEL_TRABAJO_DIARIO = 9000;

export interface Acceso {
  entrada: EntradaMenu;
  /** Nombre del módulo donde el menú muestra la pantalla: distingue dos que se llaman igual. */
  modulo: string;
}

export interface AccesosDeInicio {
  tarjetas: Acceso[];
  /** Los módulos con todas sus pantallas; vacío cuando ya salen todas como tarjetas. */
  bloques: GrupoVisible[];
}

/** Una pantalla del menú, con lo que decide si tiene tarjeta y dónde va. */
interface Candidata extends Acceso {
  orden: number | undefined;
  posicion: number;
}

interface Destacada extends Candidata {
  marca: number;
}

const entradasDe = (grupo: GrupoVisible): EntradaMenu[] => grupo.secciones.flatMap((seccion) => seccion.entradas);

function candidatasDe(menu: GrupoVisible[]): Candidata[] {
  return menu
    .flatMap((grupo) =>
      entradasDe(grupo).map((entrada) => ({ entrada, modulo: grupo.titulo, orden: grupo.ordenEnInicio })),
    )
    .map((candidata, posicion) => ({ ...candidata, posicion }));
}

function marcaDe(entrada: EntradaMenu, filtro: FiltroMenu): number | false {
  const { destacada = false } = entrada;
  return typeof destacada === 'function' ? destacada(filtro) : destacada;
}

/** Las rutas que cada módulo marca como principales (dos como máximo), con su marca. */
function marcadas(modulos: readonly DefinicionModuloCliente[], filtro: FiltroMenu): Map<string, number> {
  const porModulo = gruposPermitidos(modulos, filtro).flatMap((grupo) =>
    entradasDe(grupo)
      .flatMap((entrada) => {
        const marca = marcaDe(entrada, filtro);
        return marca === false ? [] : [{ ruta: entrada.ruta, marca }];
      })
      .sort((a, b) => a.marca - b.marca)
      .slice(0, DESTACADAS_POR_MODULO),
  );
  return new Map(porModulo.map(({ ruta, marca }) => [ruta, marca]));
}

const turno = ({ orden }: Candidata): number => orden ?? SIN_ORDEN;
const esDiaria = ({ orden }: Candidata): number => Number(orden !== undefined && orden < LIMITE_DEL_TRABAJO_DIARIO);

/** Primero el trabajo diario; dentro de él, la marca es la ronda y en cada ronda manda el turno del módulo. */
const porPrioridad = (a: Destacada, b: Destacada): number =>
  esDiaria(b) - esDiaria(a) || a.marca - b.marca || turno(a) - turno(b) || a.posicion - b.posicion;

/** Juntas por módulo, en el orden de los turnos. */
const enPantalla = (a: Destacada, b: Destacada): number =>
  turno(a) - turno(b) || a.modulo.localeCompare(b.modulo) || a.marca - b.marca || a.posicion - b.posicion;

/**
 * Lo que Inicio ofrece a la persona (mismos permisos, módulos y funciones que el menú). El tope por módulo se mira en
 * el módulo que marca la pantalla; el nombre y el lugar de la tarjeta, en el que el menú la muestra.
 */
export function accesosDeInicio(modulos: readonly DefinicionModuloCliente[], filtro: FiltroMenu): AccesosDeInicio {
  const menu = construirMenu(modulos, filtro);
  const todas = candidatasDe(menu);
  const comoAcceso = ({ entrada, modulo }: Candidata): Acceso => ({ entrada, modulo });
  if (todas.length <= MAXIMO_DE_TARJETAS) return { tarjetas: todas.map(comoAcceso), bloques: [] };
  const marcas = marcadas(modulos, filtro);
  const elegidas = todas
    .flatMap((candidata) => {
      const marca = marcas.get(candidata.entrada.ruta);
      return marca === undefined ? [] : [{ ...candidata, marca }];
    })
    .sort(porPrioridad)
    .slice(0, MAXIMO_DE_TARJETAS)
    .sort(enPantalla);
  return { tarjetas: elegidas.map(comoAcceso), bloques: menu };
}
