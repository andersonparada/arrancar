import { describe, expect, it } from 'vitest';
import { NATURALEZAS } from './naturalezas';

/** El código de la matriz del servidor, leído como texto (la prueba vigila que ambos catálogos no se separen). */
const MATRIZ_DEL_SERVIDOR = import.meta.glob('../../../../../../servidor/src/modulos/planilla/dominio/naturalezas.ts', {
  query: '?raw',
  import: 'default',
  eager: true,
});

/** Las naturalezas del servidor con su tipo y si solo las pone el motor, leídas de su definición. */
function naturalezasDelServidor(): Map<string, { tipo: string; soloDeSistema: boolean }> {
  const texto = Object.values(MATRIZ_DEL_SERVIDOR)[0] as string;
  const bloque = texto.slice(texto.indexOf('export const NATURALEZAS = {'), texto.indexOf('} as const satisfies'));
  const encontradas = new Map<string, { tipo: string; soloDeSistema: boolean }>();
  const entradas = bloque.split(/\n {2}(?=[a-z0-9_]+: )/).slice(1);
  for (const entrada of entradas) {
    const clave = /^([a-z0-9_]+): /.exec(entrada)?.[1] ?? '';
    const tipo = /\b(ingreso|descuento|aporte|provision)\(/.exec(entrada)?.[1] ?? '';
    const deSistema = ['soloDeSistema', 'aporte(', 'provision('].some((marca) => entrada.includes(marca));
    encontradas.set(clave, { tipo: tipo === 'aporte' ? 'aporte_patronal' : tipo, soloDeSistema: deSistema });
  }
  return encontradas;
}

describe('catálogo de naturalezas del cliente', () => {
  it('tiene las mismas naturalezas, con el mismo tipo, que la matriz del servidor', () => {
    const delServidor = naturalezasDelServidor();
    expect(delServidor.size).toBeGreaterThan(25);
    const delCliente = new Map(NATURALEZAS.map((n) => [n.clave, n.tipo]));
    expect([...delCliente.keys()].sort()).toEqual([...delServidor.keys()].sort());
    for (const [clave, { tipo }] of delServidor) expect(delCliente.get(clave), clave).toBe(tipo);
  });

  it('marca como de sistema las mismas que el servidor', () => {
    const delServidor = naturalezasDelServidor();
    for (const naturaleza of NATURALEZAS) {
      expect(naturaleza.soloDeSistema, naturaleza.clave).toBe(delServidor.get(naturaleza.clave)?.soloDeSistema);
    }
  });
});
