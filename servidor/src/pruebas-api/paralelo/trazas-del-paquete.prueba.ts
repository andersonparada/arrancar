import { describe, expect, it } from 'vitest';
import '../../modulos/indice.js';
import { Nit } from '../../modulos/core/compartido/dominio/objetos-valor/nit.js';

describe('trazas de la aplicación empaquetada', () => {
  it('nombran el archivo y la línea del fuente, no los del paquete', () => {
    let pila = '';
    try {
      Nit.crear('malo');
    } catch (error) {
      pila = (error as Error).stack ?? '';
    }
    expect(pila).toMatch(/at .*crear \(.*\/objetos-valor\/nit\.ts:\d+:\d+\)/);
    expect(pila).toContain('trazas-del-paquete.prueba.ts');
    expect(pila).not.toMatch(/todo-el-codigo|\[object/);
  });
});
