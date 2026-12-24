/**
 * PL-ORD: el finiquito y lo fijado a mano usan el mismo orden que la planilla ordinaria. Cifras hechas a mano sobre
 * Q1,428.58 salariales, cuya parte embargable (35 %) es Q500.
 */
import { describe, expect, it } from 'vitest';
import { datosDe, deId, delSistema, deuda, reciboCon } from './finiquito/descuentos-de-finiquito.soporte.js';
import { descuento } from './embargos.soporte.js';
import { hayFijadaPosterior } from './embargos-fijados.js';

const SALARIO = delSistema('vacaciones_compensadas', 142_858);
const registrado = (segundo: number) => `2026-02-01 08:00:0${segundo}.000000`;

describe('PL-ORD en el finiquito', () => {
  it('las deudas con el patrono se cobran por antigüedad, lleguen como lleguen', () => {
    const vieja = { ...deuda('z', 'deuda_con_el_patrono', 30_000), constanciaFecha: '2026-01-05' };
    const nueva = { ...deuda('a', 'deuda_con_el_patrono', 30_000), constanciaFecha: '2026-02-05' };

    for (const descuentos of [
      [vieja, nueva],
      [nueva, vieja],
    ]) {
      const recibo = reciboCon([SALARIO], datosDe(descuentos));

      expect(deId(recibo, 'z')?.monto).toBe(30_000);
      expect(deId(recibo, 'a')?.monto).toBe(20_000);
    }
  });
});

describe('PL-ORD con un embargo fijado a mano', () => {
  const primero = descuento({ id: 'z', registradoEn: registrado(1) });
  const segundo = descuento({ id: 'a', registradoEn: registrado(2) });

  it('avisa de que lo fijado desplazó a otro también cuando las dos órdenes son del mismo día', () => {
    expect(hayFijadaPosterior(primero, [{ descuento: segundo, monto: 1 }], false)).toBe(true);
    expect(hayFijadaPosterior(segundo, [{ descuento: primero, monto: 1 }], false)).toBe(false);
  });
});
