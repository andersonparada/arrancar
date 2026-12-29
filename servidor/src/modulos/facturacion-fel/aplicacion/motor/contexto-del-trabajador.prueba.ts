import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const HTTP = new URL('../../http/', import.meta.url);

describe('contexto del trabajador', () => {
  it('ninguna ruta puede armar un operador con su alcance', () => {
    const archivos = readdirSync(HTTP).filter((nombre) => nombre.endsWith('.ts'));
    const loImportan = archivos.filter((nombre) =>
      /contexto-del-trabajador|motor\//.test(readFileSync(new URL(nombre, HTTP), 'utf8')),
    );

    expect(archivos.length).toBeGreaterThan(0);
    expect(loImportan).toEqual([]);
  });
});
