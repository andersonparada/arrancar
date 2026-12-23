/** Regla de arquitectura (CU-CT-c §7.4): quien reabre un ciclo le devuelve lo que tenía en variación. */
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const APLICACION = join(import.meta.dirname, '../..');

const fuentes = readdirSync(APLICACION, { recursive: true, encoding: 'utf8' })
  .filter((ruta) => ruta.endsWith('.ts') && !ruta.endsWith('.prueba.ts'))
  .map((ruta) => ({ ruta, texto: readFileSync(join(APLICACION, ruta), 'utf8') }));

describe('los caminos que reabren un ciclo', () => {
  const quienReabre = fuentes.filter(({ texto }) => texto.includes('ciclo.reabrir('));

  it('son los tres conocidos', () => {
    expect(quienReabre).toHaveLength(3);
  });

  it.each(quienReabre)('$ruta devuelve la variación', ({ texto }) => {
    expect(texto).toContain('devolverLaVariacion(');
  });
});
