import { describe, expect, it } from 'vitest';
import { hallazgoDeLoPasadoDeMas } from './costos-de-produccion.js';

/** El caso J de `PRODUCCION.md` §14.1: gastado Q3,000 de mano de obra. */
const costos = (pasado: number) => ({
  manoDeObra: { pasado, gastado: 300_000 },
  gastosIndirectos: { pasado: 0, gastado: 0 },
});

describe('lo pasado a producción contra lo gastado', () => {
  it('si se pasó menos de lo gastado, no dice nada', () => {
    expect(hallazgoDeLoPasadoDeMas(costos(255_000), 12)).toEqual([]);
  });

  it('si se pasó más, avisa y en diciembre pide motivo', () => {
    const [enMarzo] = hallazgoDeLoPasadoDeMas(costos(320_000), 3);
    expect(enMarzo).toMatchObject({ codigo: 'produccion_pasada_de_mas', nivel: 'aviso' });
    expect(enMarzo!.mensaje).toContain('se pasaron Q 3,200.00');
    expect(hallazgoDeLoPasadoDeMas(costos(320_000), 12)[0]!.nivel).toBe('pide_motivo');
  });
});
