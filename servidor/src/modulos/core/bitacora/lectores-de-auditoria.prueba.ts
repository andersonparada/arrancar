/**
 * Regla S15: todo lector de `core.auditoria` aplica el filtro de recursos sensibles o está en la lista de abajo con
 * el recurso propio, no sensible, que lee. Un lector nuevo obliga a decidir una de las dos cosas.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { definicionesModulos } from '../../indice.js';

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const ESCRITOR = 'core/compartido/infraestructura/auditoria-postgres.ts';

/** Lectores que solo miran un recurso propio sin datos sensibles. */
const LECTORES_DE_RECURSOS_ABIERTOS: Record<string, readonly string[]> = {
  'empresas/infraestructura/persistencia/historial-de-la-carga.drizzle.ts': ['empresas.cargas-iniciales'],
  'bancos/infraestructura/persistencia/consultas-de-correlativos-de-cheques.drizzle.ts': ['bancos.cheques'],
  'bancos/infraestructura/persistencia/consultas-de-correlativos.drizzle.ts': [
    'bancos.movimientos',
    'bancos.transferencias',
  ],
};

function archivosDe(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) return entrada.name === 'migraciones' ? [] : archivosDe(ruta);
    return ruta.endsWith('.ts') ? [ruta] : [];
  });
}

const lectores = archivosDe(RAIZ)
  .map((ruta) => relative(RAIZ, ruta).replaceAll('\\', '/'))
  .filter((ruta) => ruta !== ESCRITOR && !ruta.endsWith('.prueba.ts'))
  .filter((ruta) => readFileSync(join(RAIZ, ruta), 'utf8').includes('auditoria.tablas.js'));

describe('lectores de core.auditoria', () => {
  it('cada uno filtra los recursos sensibles o es un lector de recursos abiertos conocido', () => {
    const sinRegla = lectores.filter(
      (ruta) =>
        !readFileSync(join(RAIZ, ruta), 'utf8').includes('filtro-de-auditoria') &&
        !(ruta in LECTORES_DE_RECURSOS_ABIERTOS),
    );

    expect(sinRegla).toEqual([]);
  });

  it('ningún recurso abierto de la lista es sensible', () => {
    const sensibles = new Set(definicionesModulos.flatMap((m) => (m.recursosSensibles ?? []).map((r) => r.recurso)));
    const abiertos = Object.values(LECTORES_DE_RECURSOS_ABIERTOS).flat();

    expect(abiertos.filter((recurso) => sensibles.has(recurso))).toEqual([]);
  });
});
