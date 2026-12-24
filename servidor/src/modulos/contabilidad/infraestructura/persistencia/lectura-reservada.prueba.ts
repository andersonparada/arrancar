/**
 * P-14: el tercero de una línea de lectura reservada solo lo ve quien tiene el permiso. Todo lector de Contabilidad que
 * lea el tercero de las líneas usa las expresiones de `lectura-reservada.ts` (`terceroVisible`, `claveDelAuxiliar`,
 * `reservaLevantada`) y no la columna: un lector nuevo obliga a pasar por ellas o a figurar aquí, con el motivo.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const CARPETA = fileURLToPath(new URL('.', import.meta.url));

const archivos = readdirSync(CARPETA).filter((nombre) => nombre.endsWith('.ts') && !nombre.includes('.prueba'));
const leer = (nombre: string) => readFileSync(`${CARPETA}${nombre}`, 'utf8');

/** Lo único que puede nombrar la columna del tercero de una línea: las expresiones de lectura y el filtro por vacío. */
const PUEDEN_NOMBRAR_LA_COLUMNA = new Set(['lectura-reservada.ts', 'consultas-del-auxiliar.drizzle.ts']);

describe('lectura reservada de las líneas contables', () => {
  it('ningún lector nombra la columna del tercero de la línea fuera de las expresiones de lectura', () => {
    const infractores = archivos.filter(
      (nombre) => leer(nombre).includes('lineasDePartida.terceroId') && !PUEDEN_NOMBRAR_LA_COLUMNA.has(nombre),
    );

    expect(infractores).toEqual([]);
  });

  it('el auxiliar solo usa la columna del tercero para exigir que exista o que falte y para unir su nombre enmascarado', () => {
    const usos = leer('consultas-del-auxiliar.drizzle.ts').match(/.*lineasDePartida\.terceroId.*/g) ?? [];

    expect(
      usos.every((uso) => uso.includes('isNotNull') || uso.includes('isNull') || uso.includes('innerJoin(terceros')),
    ).toBe(true);
  });

  it('el lector que trae la línea completa también pide si la reserva está levantada', () => {
    const lectores = archivos.filter((nombre) => leer(nombre).includes('linea: lineasDePartida'));

    expect(lectores.length).toBeGreaterThan(0);
    for (const nombre of lectores) expect(leer(nombre), nombre).toContain('reservaLevantada');
  });

  it('quien muestra el nombre del tercero lo une por el tercero visible o lo enmascara', () => {
    const lectores = archivos.filter(
      (nombre) => nombre !== 'lectura-reservada.ts' && leer(nombre).includes('terceros.nombreMostrar'),
    );

    expect(lectores.length).toBeGreaterThan(0);
    for (const nombre of lectores) {
      expect(leer(nombre), nombre).toContain('eq(terceros.id, terceroVisible)');
      expect(leer(nombre), nombre).not.toContain('eq(terceros.id, lineasDePartida.terceroId)');
    }
  });
});
