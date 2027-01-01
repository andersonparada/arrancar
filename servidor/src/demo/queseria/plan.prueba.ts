import { describe, expect, it } from 'vitest';
import { diaDeLaSemana } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { cuentaDelCasoF } from './cuenta.js';
import { PRODUCTOS } from './datos.js';
import { cifrasDeLaQueseria, diaDeCobro, ventasDeLaQueseria } from './dinero.js';
import { planDeLaQueseria } from './plan.js';

describe('las cuatro semanas de la quesería', () => {
  const plan = planDeLaQueseria({ dia: '2027-01-04' });

  it('son tinas de lunes, miércoles y viernes, sin asuetos, antes del día de enseñar', () => {
    expect(plan.tinas.map(({ fecha }) => fecha)).toEqual([
      ...['2026-12-07', '2026-12-09', '2026-12-11', '2026-12-14', '2026-12-16', '2026-12-18'],
      ...['2026-12-21', '2026-12-23', '2026-12-28', '2026-12-30'],
    ]);
    expect(plan.fechaDeInicio).toBe('2026-12-01');
  });

  it('nunca vende más de lo que salió ni en un día que no ha pasado', () => {
    for (const dia of ['2026-12-31', '2027-01-04', '2027-01-25']) {
      const otro = planDeLaQueseria({ dia });
      const ventas = ventasDeLaQueseria(otro);
      expect(ventas.every(({ fecha }) => fecha < dia && diaDeLaSemana(fecha) !== 0)).toBe(true);
      expect(cifrasDeLaQueseria(otro).existencias).toMatchObject({ LECHE: 100, SUERO: 0 });
      expect(cifrasDeLaQueseria(otro).existencias.QUESO).toBeGreaterThan(1);
    }
  });

  it('lo fiado se cobra la semana siguiente y lo último queda por cobrar', () => {
    const fiado = ventasDeLaQueseria(plan).filter(({ cliente }) => cliente !== null);
    expect(diaDeCobro(plan, fiado[0]!)).toBe('2026-12-14');
    expect(diaDeCobro(plan, fiado.at(-1)!)).toBeNull();
    expect(cifrasDeLaQueseria(plan).porCobrar).toBeGreaterThan(0);
  });

  it('usa pocos artículos', () => {
    expect(PRODUCTOS.length + 1).toBeLessThanOrEqual(12);
  });

  it('en la tina del caso F, quedan Q354.92 después de la leche y el 5 %', () => {
    expect(cuentaDelCasoF()).toEqual({
      ...{ venta: 77_360, leche: 38_000, impuesto: 3_868, queda: 35_492 },
      litrosPorLibraDeQueso: '3.51',
    });
  });
});
