import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/*
 * RLS no protege columnas: lo que está en disputa y con qué se midió tienen un solo lector, el que mide (§43.3 e). Los
 * demás eligen sus columnas y ninguno lee completas las dos tablas.
 */

const FUENTES = fileURLToPath(new URL('../../../../', import.meta.url));

/** Dónde pueden nombrarse: su definición, quien las escribe al medir y la lista de lo que no se registra. */
const PUEDEN_NOMBRARLAS = [
  'modulos/planilla/infraestructura/persistencia/lineas-de-recibo.tablas.ts',
  'modulos/planilla/infraestructura/persistencia/lineas-de-recibo.restricciones.ts',
  'modulos/planilla/infraestructura/persistencia/recibos.tablas.ts',
  'modulos/planilla/infraestructura/persistencia/medicion-de-disputa.mapeador.ts',
  'modulos/planilla/infraestructura/persistencia/lineas-retenidas.consulta.ts',
  'modulos/planilla/infraestructura/persistencia/retenciones.drizzle.ts',
  'registro-seguro.ts',
];

const LAS_COLUMNAS = /montoEnDisputa|monto_en_disputa|medicionDeEmbargos|medicion_de_embargos/;

const LECTURAS_COMPLETAS = [
  /\.select\(\)\s*\.from\((recibos|lineasDeRecibo)\b/,
  /\b(linea|recibo|fila):\s*(recibos|lineasDeRecibo)\s*[,}]/,
  /getTableColumns\((recibos|lineasDeRecibo)\)/,
  /select\s+(\w+\.)?\*\s+from\s+planilla\.(recibos|lineas_de_recibo)\b/i,
  /to_jsonb?\((l|rc|r)\)/,
];

const archivos = (carpeta: string): string[] =>
  readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) return entrada.name === 'pruebas-api' ? [] : archivos(ruta);
    return /\.ts$/.test(entrada.name) && !/\.(prueba|soporte)\.ts$/.test(entrada.name) ? [ruta] : [];
  });

const codigo = archivos(FUENTES).map((ruta) => ({
  ruta: relative(FUENTES, ruta).replaceAll('\\', '/'),
  texto: readFileSync(ruta, 'utf8'),
}));

describe('el lector único de la medición de los embargos', () => {
  it('ningún otro archivo nombra lo que está en disputa ni la medición', () => {
    const otros = codigo.filter(({ ruta, texto }) => !PUEDEN_NOMBRARLAS.includes(ruta) && LAS_COLUMNAS.test(texto));
    expect(otros.map(({ ruta }) => ruta)).toEqual([]);
  });

  it('nadie lee completos los recibos ni sus líneas, salvo la definición de sus columnas', () => {
    const completas = codigo
      .filter(({ ruta }) => !ruta.endsWith('.tablas.ts'))
      .filter(({ texto }) => LECTURAS_COMPLETAS.some((patron) => patron.test(texto)));
    expect(completas.map(({ ruta }) => ruta)).toEqual([]);
  });
});
