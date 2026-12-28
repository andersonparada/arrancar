import { readdirSync, readFileSync } from 'node:fs';
import { join, posix, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Carpeta `servidor/src`. */
export const FUENTES = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

/** Texto de cada `.ts` del servidor, por su ruta relativa a `src` (siempre con `/`) y en orden. */
export type CodigoPorRuta = ReadonlyMap<string, string>;

/** Módulo que carga todos los demás: quien llega a él carga la aplicación entera. */
const APLICACION_ENTERA = 'modulos/indice.ts';
/** Hacen algo al importarse (arrancan el servidor, migran, siembran, suben las copias). */
const GUIONES = new Set([
  'principal.ts',
  'demo/comando.ts',
  'modulos/core/base-datos/migrar.ts',
  'modulos/core/base-datos/sembrar.ts',
  'modulos/core/respaldos/nube.ts',
]);
const DE_PRUEBAS = /\.(prueba|soporte)\.ts$|\/pruebas\/|^pruebas-api\/|soporte-de-pruebas|sembrado-de-prueba/;
const IMPORTACION =
  /(?:^|\n)\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"](\.{1,2}\/[^'"]+)['"]|\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
const SUSTITUYE_MODULOS = /\bvi(?:test)?\s*\.\s*(?:mock|doMock|resetModules)\b/;
const CONEXION = 'modulos/core/base-datos/conexion.ts';
const IMPORTA_PG = /(?:^|\n)import (?!type\b)[^;]*\sfrom 'pg'/;

/** Lee todo el código del servidor (unos 10,000 archivos). */
export function leerCodigo(carpeta: string = FUENTES): CodigoPorRuta {
  const rutas = readdirSync(carpeta, { recursive: true, encoding: 'utf8' })
    .map((ruta) => ruta.replaceAll('\\', '/'))
    .filter((ruta) => ruta.endsWith('.ts'))
    .sort();
  return new Map(rutas.map((ruta) => [ruta, readFileSync(join(carpeta, ruta), 'utf8')]));
}

/** Código que se empaqueta: ni pruebas, ni sus apoyos, ni guiones que hacen algo al importarse. */
export function esDeLaAplicacion(ruta: string): boolean {
  return ruta.endsWith('.ts') && !ruta.startsWith('..') && !DE_PRUEBAS.test(ruta) && !GUIONES.has(ruta);
}

/** Archivos del servidor que importa un archivo, sin los `import type`. */
export function importacionesDe(ruta: string, texto: string): string[] {
  return [...texto.matchAll(IMPORTACION)].map((hallada) =>
    posix.join(posix.dirname(ruta), (hallada[1] ?? hallada[2])!).replace(/\.js$/, '.ts'),
  );
}

function importadores(codigo: CodigoPorRuta): Map<string, string[]> {
  const quienes = new Map<string, string[]>();
  for (const [ruta, texto] of codigo) {
    for (const importada of importacionesDe(ruta, texto)) {
      const lista = quienes.get(importada);
      if (lista) lista.push(ruta);
      else quienes.set(importada, [ruta]);
    }
  }
  return quienes;
}

/** Archivos que llegan a la aplicación entera: ella misma, quien la importa, quien importa a este, etcétera. */
function losQueCarganTodo(codigo: CodigoPorRuta): ReadonlySet<string> {
  const quienImporta = importadores(codigo);
  const laCargan = new Set([APLICACION_ENTERA]);
  for (const ruta of laCargan) for (const otra of quienImporta.get(ruta) ?? []) laCargan.add(otra);
  return laCargan;
}

type Condicion = (texto: string, importadas: readonly string[]) => boolean;

/** Busca en una prueba y en sus apoyos (lo que importa que no es de la aplicación). */
function buscador(codigo: CodigoPorRuta, cumple: Condicion): (ruta: string) => boolean {
  const mirar = (ruta: string, vistas: Set<string>): boolean => {
    const texto = codigo.get(ruta);
    if (texto === undefined || vistas.has(ruta)) return false;
    vistas.add(ruta);
    const importadas = importacionesDe(ruta, texto);
    return cumple(texto, importadas) || importadas.some((otra) => !esDeLaAplicacion(otra) && mirar(otra, vistas));
  };
  return (ruta) => mirar(ruta, new Set());
}

/**
 * De lo pedido en la línea de órdenes, las rutas que no corresponden a ninguna prueba. Vitest las omite sin avisar si otra de las
 * pedidas sí existe, y la corrida sale en verde.
 * @param carpeta Desde donde se pidieron: la del servidor.
 */
export function pruebasQueNoExisten(codigo: CodigoPorRuta, pedidas: readonly string[], carpeta: string): string[] {
  const pruebas = [...codigo.keys()].filter((ruta) => ruta.endsWith('.prueba.ts')).map((ruta) => `src/${ruta}`);
  return pedidas.filter((pedida) => {
    if (pedida.startsWith('-') || !/\.ts(:\d+)?$|^(\.\/)?src\//.test(pedida)) return false;
    const ruta = relative(carpeta, resolve(carpeta, pedida)).replaceAll('\\', '/').replace(/:\d+$/, '');
    return !pruebas.some((prueba) => prueba.includes(ruta));
  });
}

/** Pruebas que necesitan las bases preparadas, según con qué código corren. Las demás no usan PostgreSQL. */
export interface PruebasConBase {
  /** Con la aplicación empaquetada. Casi todas cargan sus 6,500 módulos: uno por uno tardan decenas de segundos. */
  empaquetadas: string[];
  /** Con los fuentes: sustituyen un módulo con `vi.mock`, y el paquete ya trae el original. */
  conSustitutos: string[];
}

/** Reparte las pruebas por lo que cargan. */
export function repartirPruebas(codigo: CodigoPorRuta): PruebasConBase {
  const carganTodo = losQueCarganTodo(codigo);
  const usaLaBase = buscador(codigo, (texto, importadas) => importadas.includes(CONEXION) || IMPORTA_PG.test(texto));
  const sustituye = buscador(codigo, (texto) => SUSTITUYE_MODULOS.test(texto));
  const conBase = [...codigo.keys()].filter(
    (ruta) => ruta.endsWith('.prueba.ts') && (carganTodo.has(ruta) || usaLaBase(ruta)),
  );
  return {
    empaquetadas: conBase.filter((ruta) => !sustituye(ruta)),
    conSustitutos: conBase.filter(sustituye),
  };
}
