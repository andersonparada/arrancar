import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const MODULOS = join(dirname(fileURLToPath(import.meta.url)), '../../../cliente/src/modulos');

/** Módulos del cliente cuyos textos admiten recursos generados (tienen la marca de ventanas). */
function modulosGenerables(): string[] {
  return readdirSync(MODULOS).filter((modulo) => {
    const textos = join(MODULOS, modulo, 'textos.ts');
    return existsSync(textos) && readFileSync(textos, 'utf8').includes('// generador: ventanas');
  });
}

describe('ayuda.ts escrito a mano', () => {
  it('lleva las marcas del generador en todo módulo donde se pueden generar recursos', () => {
    const conAyuda = modulosGenerables().filter((m) => existsSync(join(MODULOS, m, 'ayuda.ts')));
    expect(conAyuda).toContain('empresas');
    for (const modulo of conAyuda) {
      const ayuda = readFileSync(join(MODULOS, modulo, 'ayuda.ts'), 'utf8');
      expect(ayuda, `${modulo}/ayuda.ts sin marca ayuda`).toContain('// generador: ayuda');
      expect(ayuda, `${modulo}/ayuda.ts sin marca vacios`).toContain('// generador: vacios');
    }
  });
});
