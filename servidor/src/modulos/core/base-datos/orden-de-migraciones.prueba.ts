import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CARPETA_MODULOS = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

type Bitacora = { entries: Array<{ idx: number; when: number; tag: string }> };
type Instantanea = { id: string; prevId: string };

const bitacoras = readdirSync(CARPETA_MODULOS)
  .map((clave) => ({ clave, ruta: join(CARPETA_MODULOS, clave, 'migraciones', 'meta', '_journal.json') }))
  .filter(({ ruta }) => existsSync(ruta))
  .map(({ clave, ruta }) => ({ clave, carpeta: dirname(ruta), bitacora: leerJson<Bitacora>(ruta) }));

function leerJson<T>(ruta: string): T {
  return JSON.parse(readFileSync(ruta, 'utf8')) as T;
}

function instantanea(carpeta: string, idx: number): Instantanea {
  return leerJson(join(carpeta, `${String(idx).padStart(4, '0')}_snapshot.json`));
}

/**
 * El migrador de drizzle solo corre las migraciones con `when` mayor que la última aplicada: si una nueva trae un `when`
 * menor se salta sin aviso en las bases que ya tienen la anterior.
 */
describe('el orden de las migraciones de cada módulo', () => {
  it.each(bitacoras)('$clave: idx sin huecos y `when` creciente', ({ bitacora }) => {
    const desordenadas = bitacora.entries
      .filter((entrada, i) => entrada.idx !== i || (i > 0 && entrada.when <= bitacora.entries[i - 1]!.when))
      .map((entrada) => entrada.tag);

    expect(desordenadas).toEqual([]);
  });

  // Dos ramas que numeran sobre la misma migración dejan una instantánea que no sigue de la anterior: `bd:generar`
  // partiría de un esquema sin las tablas de la otra rama y las volvería a crear.
  it.each(bitacoras)('$clave: cada instantánea sigue de la anterior', ({ carpeta, bitacora }) => {
    const sueltas = bitacora.entries
      .slice(1)
      .filter(({ idx }) => instantanea(carpeta, idx).prevId !== instantanea(carpeta, idx - 1).id)
      .map((entrada) => entrada.tag);

    expect(sueltas).toEqual([]);
  });
});
