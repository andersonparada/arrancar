import { describe, expect, it } from 'vitest';
import { ARTICULOS, costoDeLaCanal, DESPIECES } from './datos.js';
import { cifrasDeLaCarniceria, librasDeUnMonto, ventasDeLaCarniceria } from './dinero.js';
import { historiaDeLaCarniceria } from './historia.js';
import { pdfDelDictamen } from './dictamen.js';
import { planDeLaCarniceria } from './plan.js';

const DIAS = ['2026-12-31', '2027-01-04', '2027-01-25', '2027-04-05'];

describe('las cuatro semanas de la carnicería', () => {
  it('cada semana abre, vende y cierra en días que ya pasaron, en orden', () => {
    for (const dia of DIAS) {
      const { semanas } = planDeLaCarniceria({ dia });
      const dias = semanas.flatMap(({ primero, medio, ultimo }) => [primero, medio, ultimo]);
      expect(dias.every((fecha, i) => fecha < dia && (i === 0 || fecha > dias[i - 1]!))).toBe(true);
      const hechos = historiaDeLaCarniceria(planDeLaCarniceria({ dia })).map(({ fecha }) => fecha);
      expect(hechos).toEqual([...hechos].sort((a, b) => a.localeCompare(b)));
    }
  });

  it('no vende más de lo que salió y deja las existencias que se cuentan en vivo', () => {
    const { existencias, porCobrar, bancoMasGuardado } = cifrasDeLaCarniceria(
      planDeLaCarniceria({ dia: '2027-01-04' }),
    );
    expect(Object.values(existencias).every((libras) => libras >= 0)).toBe(true);
    expect(existencias).toMatchObject({ MOLIDA: 4.5, TOCINO: 35, 'CANAL-RES': 480, 'CANAL-CERDO': 0, COSTILLA: 5 });
    expect(porCobrar).toBeGreaterThan(0);
    expect(bancoMasGuardado).toBeGreaterThan(0);
  });

  it('las ventas son por libra y por monto', () => {
    const lineas = ventasDeLaCarniceria(planDeLaCarniceria({ dia: '2027-01-04' })).flatMap((venta) => venta.lineas);
    expect(lineas.filter(({ monto }) => monto !== undefined)).toHaveLength(4);
    expect(librasDeUnMonto(3000, 2400)).toBe(1.25);
    expect(librasDeUnMonto(2500, 4800)).toBe(0.5208);
  });

  it('usa hasta 12 artículos y cada despiece no pesa más que su materia prima', () => {
    expect(Object.keys(ARTICULOS).length).toBeLessThanOrEqual(12);
    for (const { tanda, sale } of Object.values(DESPIECES)) {
      expect(Object.values(sale).reduce((total, libras) => total + libras, 0)).toBeLessThan(tanda);
    }
    expect([costoDeLaCanal('res'), costoDeLaCanal('cerdo')]).toEqual([864_000, 231_000]);
  });

  it('el dictamen de ejemplo es un PDF', async () => {
    const pdf = await pdfDelDictamen();
    expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });
});
