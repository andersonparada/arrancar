import { describe, expect, it } from 'vitest';
import { unoPorUno } from './concurrencia.js';

describe('unoPorUno', () => {
  it('no empieza una tarea hasta que termina la anterior y conserva el orden', async () => {
    const pasos: string[] = [];
    const resultados = await unoPorUno([2, 1], async (espera, posicion) => {
      pasos.push(`empieza ${posicion}`);
      await new Promise((resolver) => setTimeout(resolver, espera));
      pasos.push(`termina ${posicion}`);
      return espera * 10;
    });
    expect(resultados).toEqual([20, 10]);
    expect(pasos).toEqual(['empieza 0', 'termina 0', 'empieza 1', 'termina 1']);
  });

  it('si una falla, no lanza las siguientes', async () => {
    const lanzadas: number[] = [];
    const tarea = async (numero: number) => {
      lanzadas.push(numero);
      if (numero === 2) throw new Error('falla');
    };
    await expect(unoPorUno([1, 2, 3], tarea)).rejects.toThrow('falla');
    expect(lanzadas).toEqual([1, 2]);
  });
});
