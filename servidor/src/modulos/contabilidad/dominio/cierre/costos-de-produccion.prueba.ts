import { describe, expect, it } from 'vitest';
import { hallazgoDeLaVariacionDeProduccion, hallazgoDeLoPasadoDeMas } from './costos-de-produccion.js';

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

  it('lo pasado desde cuentas de administración o ventas no se compara', () => {
    const otros = { pasado: 320_000, gastado: 0, enOtrosGastos: true };

    expect(hallazgoDeLoPasadoDeMas({ manoDeObra: otros, gastosIndirectos: otros }, 12)).toEqual([]);
  });

  it('sin cuenta enlazada a la mano de obra compara todo junto contra los gastos de producción', () => {
    const datos = { manoDeObraSinCuenta: true, manoDeObra: { pasado: 255_000, gastado: 0 } };
    const conGasto = (gastado: number) => ({ ...datos, gastosIndirectos: { pasado: 10_000, gastado } });

    expect(hallazgoDeLoPasadoDeMas(conGasto(300_000), 12)).toEqual([]);
    expect(hallazgoDeLoPasadoDeMas(conGasto(200_000), 12)[0]!.mensaje).toContain('Mano de obra y gastos indirectos');
  });
});

describe('la variación de producción al terminar el año', () => {
  it('con saldo pide motivo en diciembre y en el período de cierre', () => {
    expect([12, 13].map((mes) => hallazgoDeLaVariacionDeProduccion(-4_000, mes)[0]?.nivel)).toEqual([
      'pide_motivo',
      'pide_motivo',
    ]);
  });

  it('sin saldo o en otro mes no dice nada', () => {
    expect([...hallazgoDeLaVariacionDeProduccion(0, 12), ...hallazgoDeLaVariacionDeProduccion(4_000, 11)]).toEqual([]);
  });
});
