import { describe, expect, it } from 'vitest';
import { PlanoDemasiadoGrande } from '../../../dominio/dibujo/errores-de-dibujo.js';
import { dentado } from '../../../dominio/dibujo/figuras-de-prueba.soporte.js';
import { formaDelPlano, PARCELAS_POR_PLANO, VERTICES_POR_PLANO } from '../../../dominio/dibujo/forma-del-plano.js';
import type { MultiPoligono } from '../../../dominio/dibujo/geometria.js';
import type { DependenciasDeParcelas } from '../parcelas/dependencias-de-parcelas.js';
import { ObtenerPlano } from './obtener-plano.js';

const operador = { usuarioId: 'u', empresaId: 'e' } as Parameters<ObtenerPlano['ejecutar']>[0];

const anillo = dentado({ y: 0, vertices: 500 });
const guardada = formaDelPlano({ type: 'MultiPolygon', coordinates: [[[...anillo, anillo[0]!]]] });

/** Un plano de `cantidad` parcelas, todas con la misma forma guardada. */
function casoCon(cantidad: number, geometria: MultiPoligono = guardada) {
  const ids = Array.from({ length: cantidad }, (_, i) => `P${i}`);
  const leidas: string[] = [];
  const dependencias = {
    unidadDeTrabajo: { ejecutar: (_: unknown, trabajo: () => unknown) => trabajo() },
    consultas: {
      contarActivasDe: async () => cantidad,
      listar: async () => {
        leidas.push('parcelas');
        return ids.map((id) => ({ id, codigo: id, parcelaMadreId: null }));
      },
    },
    dibujos: {
      delPlano: async () => {
        leidas.push('dibujos');
        return ids.map((parcelaId) => ({ parcelaId, metodo: 'archivo', precisionTipicaM: null, geometria }));
      },
    },
  } as unknown as DependenciasDeParcelas;
  return { caso: new ObtenerPlano(dependencias), leidas };
}

describe('obtener el plano de una finca grande', () => {
  it.each([40, 300, PARCELAS_POR_PLANO])('con %i parcelas la respuesta no pasa del tope de vértices', async (n) => {
    const plano = await casoCon(n).caso.ejecutar(operador, 'finca');

    const total = plano.parcelas
      .flatMap(({ geometria }) => geometria.coordinates.flat())
      .reduce((suma, a) => suma + a.length - 1, 0);
    expect(plano.parcelas).toHaveLength(n);
    expect(total).toBeLessThanOrEqual(VERTICES_POR_PLANO);
    // Todas amontonadas: los avisos se cortan y se dice.
    expect(plano.avisos.length).toBeLessThanOrEqual(500);
    expect(plano.revisionIncompleta).toBe(true);
  });

  it('con más parcelas de las que se dibujan no trae ninguna', async () => {
    const { caso, leidas } = casoCon(PARCELAS_POR_PLANO + 1);

    await expect(caso.ejecutar(operador, 'finca')).rejects.toThrow(PlanoDemasiadoGrande);
    expect(leidas).toEqual([]);
  });
});
