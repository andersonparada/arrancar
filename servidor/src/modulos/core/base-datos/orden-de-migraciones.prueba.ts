import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CARPETA_MODULOS = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

type Bitacora = { entries: Array<{ idx: number; when: number; tag: string }> };

const bitacoras = readdirSync(CARPETA_MODULOS)
  .map((clave) => ({ clave, ruta: join(CARPETA_MODULOS, clave, 'migraciones', 'meta', '_journal.json') }))
  .filter(({ ruta }) => existsSync(ruta))
  .map(({ clave, ruta }) => ({ clave, bitacora: JSON.parse(readFileSync(ruta, 'utf8')) as Bitacora }));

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
});
