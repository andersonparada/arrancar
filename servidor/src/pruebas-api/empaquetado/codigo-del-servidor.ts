import { readdirSync, readFileSync } from 'node:fs';
import { join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Carpeta `servidor/src`. */
export const FUENTES = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

/** Texto de cada `.ts` del servidor, por su ruta relativa a `src` (siempre con `/`) y en orden. */
export type CodigoPorRuta = ReadonlyMap<string, string>;

/** Módulo que carga todos los demás: quien llega a él carga la aplicación entera. */
const APLICACION_ENTERA = 'modulos/indice.ts';
/** Hacen algo al importarse (arrancan el servidor, migran, siembran). */
const GUIONES = new Set(['principal.ts', 'modulos/core/base-datos/migrar.ts', 'modulos/core/base-datos/sembrar.ts']);
const DE_PRUEBAS = /\.(prueba|soporte)\.ts$|\/pruebas\/|^pruebas-api\/|soporte-de-pruebas|sembrado-de-prueba/;
const IMPORTACION =
  /(?:^|\n)\s*(?:import|export)\s+(?!type\b)(?:[^'";]*?\sfrom\s+)?['"](\.{1,2}\/[^'"]+)['"]|\bimport\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;
const SUSTITUYE_MODULOS = /\bvi\.(mock|doMock)\(/;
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

/** Si la prueba o alguno de sus apoyos se conecta a PostgreSQL por su cuenta. */
function usaLaBase(codigo: CodigoPorRuta, ruta: string, vistas = new Set<string>()): boolean {
  const texto = codigo.get(ruta);
  if (texto === undefined || vistas.has(ruta)) return false;
  vistas.add(ruta);
  const importadas = importacionesDe(ruta, texto);
  if (importadas.includes(CONEXION) || IMPORTA_PG.test(texto)) return true;
  return importadas.some((otra) => !esDeLaAplicacion(otra) && usaLaBase(codigo, otra, vistas));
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
  const conBase = [...codigo.keys()].filter(
    (ruta) => ruta.endsWith('.prueba.ts') && (carganTodo.has(ruta) || usaLaBase(codigo, ruta)),
  );
  const sustituye = (ruta: string): boolean => SUSTITUYE_MODULOS.test(codigo.get(ruta)!);
  return {
    empaquetadas: conBase.filter((ruta) => !sustituye(ruta)),
    conSustitutos: conBase.filter(sustituye),
  };
}
