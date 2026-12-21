/**
 * H4 de la revisión de `seguridad` de PL-EL: la única barrera de un dato de salud no puede ser un `join` que nadie
 * olvide. Solo el repositorio de protecciones (y lo que la define) nombra la tabla; todo lo demás (la terminación, la
 * ficha, los reportes, el Excel) pregunta por las funciones de la base o por el caso de uso con permiso.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const RAIZ = fileURLToPath(new URL('../../../..', import.meta.url));
const PERSISTENCIA = 'modulos/planilla/infraestructura/persistencia';

const PERMITIDOS = new Set([
  `${PERSISTENCIA}/protecciones-de-maternidad.tablas.ts`,
  `${PERSISTENCIA}/protecciones-de-maternidad.llaves.ts`,
  `${PERSISTENCIA}/protecciones-de-maternidad.restricciones.ts`,
  `${PERSISTENCIA}/repositorio-de-protecciones.drizzle.ts`,
  `${PERSISTENCIA}/proteccion-de-maternidad.mapeador.ts`,
  'modulos/core/base-datos/restricciones-de-planilla.ts',
]);

const NOMBRA_LA_TABLA = /protecciones-de-maternidad\.tablas|protecciones_de_maternidad|proteccionesDeMaternidad/;

function archivosDe(carpeta: string): string[] {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) return entrada.name === 'migraciones' ? [] : archivosDe(ruta);
    return ruta.endsWith('.ts') && !ruta.endsWith('.prueba.ts') ? [ruta] : [];
  });
}

describe('estructura de la protección de maternidad', () => {
  it('solo el repositorio y lo que define la tabla la nombran', () => {
    const intrusos = archivosDe(RAIZ)
      .map((ruta) => relative(RAIZ, ruta).replaceAll('\\', '/'))
      .filter((ruta) => !PERMITIDOS.has(ruta))
      .filter((ruta) => NOMBRA_LA_TABLA.test(readFileSync(join(RAIZ, ruta), 'utf8')));

    expect(intrusos).toEqual([]);
  });

  it('el DTO de la ficha y de las listas no trae nada de la protección', () => {
    const dto = readFileSync(join(RAIZ, 'modulos/planilla/aplicacion/dto/trabajador.dto.ts'), 'utf8');

    expect(dto).not.toMatch(/proteccion|embarazo|lactancia/i);
  });
});
