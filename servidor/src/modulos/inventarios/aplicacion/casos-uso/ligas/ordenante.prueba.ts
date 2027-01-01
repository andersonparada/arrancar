import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { DependenciasDeLigas } from './dependencias.js';
import { sinLoOrdenado } from './ordenante.js';

describe('lo que se puede ligar desde Inventarios', () => {
  it('quita lo que ordenó un módulo encendido, preguntando una sola vez por todas las entradas', async () => {
    const consultas: string[][] = [];
    const dependencias = {
      modulosActivos: { activosPara: async () => new Set(['compras']) },
      ligas: {
        ordenantesDe: async (ids: string[]) => {
          consultas.push(ids);
          return new Map([
            ['de-orden', 'compras'],
            ['de-apagado', 'otro'],
          ]);
        },
      },
    } as unknown as DependenciasDeLigas;
    const entradas = ['a-mano', 'de-orden', 'de-apagado'].map((id) => ({ id }));

    const libres = await sinLoOrdenado(dependencias, { cuentaId: 'c' } as Operador, entradas);

    expect(libres.map((e) => e.id)).toEqual(['a-mano', 'de-apagado']);
    expect(consultas).toEqual([['a-mano', 'de-orden', 'de-apagado']]);
  });
});
