import { dirname, join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { FUENTES } from './codigo-del-servidor.js';
import { carpetaDeLoCompilado, carpetaDelPaquete, RUTA_EMPAQUETADA, usarPaquete } from './paquete.js';

const codigo = (cambios: Record<string, string> = {}): Map<string, string> =>
  new Map(Object.entries({ 'aplicacion.ts': 'export {};', 'modulos/a/suma.prueba.ts': 'it();', ...cambios }));

describe('carpetaDelPaquete', () => {
  it('es la misma para el mismo código, aunque cambien las pruebas', () => {
    expect(carpetaDelPaquete(codigo({ 'modulos/a/suma.prueba.ts': 'it.each();' }))).toBe(carpetaDelPaquete(codigo()));
  });

  it('es otra si cambia, se agrega o se renombra código de la aplicación', () => {
    const carpetas = [
      codigo(),
      codigo({ 'aplicacion.ts': 'export const x = 1;' }),
      codigo({ 'modulos/a/suma.ts': '' }),
      codigo({ 'modulos/a/resta.ts': '' }),
    ].map(carpetaDelPaquete);
    expect(new Set(carpetas).size).toBe(4);
    expect(carpetas[0]).toMatch(RUTA_EMPAQUETADA);
  });
});

describe('carpetaDeLoCompilado', () => {
  it('queda fuera del paquete: que exista no significa que el paquete ya esté armado', () => {
    const paquete = carpetaDelPaquete(codigo());
    expect(relative(paquete, carpetaDeLoCompilado(paquete))).toMatch(/^\.\./);
    expect(dirname(carpetaDeLoCompilado(paquete))).toBe(dirname(paquete));
  });
});

describe('usarPaquete', () => {
  const resolver = usarPaquete('/paquete').resolveId as (origen: string, desde?: string) => string | null;
  const prueba = join(FUENTES, 'pruebas-api', 'terceros.api.prueba.ts');

  it('manda al paquete lo que una prueba importa de la aplicación', () => {
    expect(resolver('../modulos/terceros/modulo.js', prueba)).toBe('/paquete/modulos/terceros/modulo.js');
    expect(resolver('../aplicacion.js', `${prueba}?v=1`)).toBe('/paquete/aplicacion.js');
  });

  it('puede limitarse a unos archivos', () => {
    const limitado = usarPaquete('/paquete', /\/paralelo\//).resolveId as typeof resolver;
    const preparacion = join(FUENTES, 'pruebas-api', 'paralelo', 'preparar-bases-paralelas.ts');
    expect(limitado('../../modulos/indice.js', preparacion)).toBe('/paquete/modulos/indice.js');
    expect(limitado('../modulos/indice.js', prueba)).toBeNull();
  });

  it('se llama distinto con cada paquete y con cada alcance: Vitest reconoce por el nombre lo que guardó en disco', () => {
    const nombres = [usarPaquete('/a'), usarPaquete('/b'), usarPaquete('/a', /\/paralelo\//)].map((p) => p.name);
    expect(new Set(nombres).size).toBe(3);
  });

  it('deja como están los apoyos de prueba, los paquetes de npm y las entradas', () => {
    expect(resolver('./soporte/escenarios.js', prueba)).toBeNull();
    expect(resolver('fastify', prueba)).toBeNull();
    expect(resolver('../../vitest.config.js', prueba)).toBeNull();
    expect(resolver(prueba)).toBeNull();
  });
});
