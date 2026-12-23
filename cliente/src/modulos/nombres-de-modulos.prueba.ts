import { describe, expect, it } from 'vitest';
import { EXCEPCIONES } from './nombres-de-modulos.excepciones';

/**
 * Prueba B de MOD-VIS: el código de un módulo no nombra otro que la cuenta puede no tener (los de su `dependeDe` sí).
 * Lo que todavía lo hace está en `nombres-de-modulos.excepciones.ts`, que **solo puede encoger**.
 */

const FUENTES = import.meta.glob<string>(['./**/*.{ts,vue}', '!./**/*.{prueba,soporte}.ts', '!./*.ts'], {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** El nombre y las dependencias se leen del `modulo.ts` de cada módulo del servidor: un módulo nuevo entra solo. */
const DEL_SERVIDOR = import.meta.glob<string>('../../../servidor/src/modulos/*/modulo.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

interface Modulo {
  nombre: string;
  dependeDe: string[];
  esencial: boolean;
}

function leerModulo(fuente: string): Modulo {
  const dependencias = /^ {2}dependeDe: \[([^\]]*)\]/m.exec(fuente)?.[1] ?? '';
  return {
    nombre: /^ {2}nombre: '([^']+)'/m.exec(fuente)?.[1] ?? '',
    dependeDe: [...dependencias.matchAll(/'([^']+)'/g)].map((hallazgo) => hallazgo[1] ?? ''),
    esencial: /^ {2}esencial: true/m.test(fuente),
  };
}

const MODULOS = new Map(
  Object.entries(DEL_SERVIDOR).map(([ruta, fuente]) => [ruta.split('/').at(-2) ?? '', leerModulo(fuente)]),
);

/** Lo que la cuenta tiene seguro si tiene el módulo: él y sus dependencias, también las indirectas. */
function garantizados(clave: string): Set<string> {
  const vistos = new Set([clave]);
  for (const actual of vistos) MODULOS.get(actual)?.dependeDe.forEach((dependencia) => vistos.add(dependencia));
  return vistos;
}

const sinComentarios = (fuente: string) =>
  fuente.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, ' ').replace(/(^|\s)\/\/.*$/gm, '$1');

const nombra = (texto: string, nombre: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}_])${nombre}(?![\\p{L}\\p{N}_])`, 'u').test(texto);

function ajenosNombrados(ruta: string, fuente: string): string[] {
  const propios = garantizados(ruta.split('/')[1] ?? '');
  const texto = sinComentarios(fuente);
  return [...MODULOS]
    .filter(([clave, modulo]) => !modulo.esencial && !propios.has(clave) && nombra(texto, modulo.nombre))
    .map(([clave]) => `${ruta.slice(2)} -> ${clave}`);
}

const encontradas = Object.entries(FUENTES).flatMap(([ruta, fuente]) => ajenosNombrados(ruta, fuente));
const exceptuadas = Object.values(EXCEPCIONES)
  .flatMap((archivos) => Object.entries(archivos))
  .flatMap(([archivo, nombrados]) => nombrados.map((nombrado) => `${archivo} -> ${nombrado}`));

describe('módulos que un módulo nombra', () => {
  it('lee las fuentes y los módulos del servidor (la prueba no queda vacía)', () => {
    expect(Object.keys(FUENTES).length).toBeGreaterThan(500);
    expect(MODULOS.size).toBeGreaterThan(15);
    expect([...MODULOS.values()].every((modulo) => modulo.nombre)).toBe(true);
  });

  it('ninguno nombra un módulo ajeno fuera de las excepciones', () => {
    expect(encontradas.filter((hallazgo) => !exceptuadas.includes(hallazgo)).sort()).toEqual([]);
  });

  it('las excepciones que ya se resolvieron se quitan de la lista', () => {
    expect(exceptuadas.filter((excepcion) => !encontradas.includes(excepcion)).sort()).toEqual([]);
  });

  it('la lista de excepciones solo puede encoger', () => {
    expect(exceptuadas.length).toBeLessThanOrEqual(122);
  });
});
