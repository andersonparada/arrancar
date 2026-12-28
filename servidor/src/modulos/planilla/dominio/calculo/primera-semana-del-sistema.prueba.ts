import { describe, expect, it } from 'vitest';
import { asuetoDe, diasEn, JORNAL_2027 } from './dia-de-descanso.soporte.js';
import { asignadoDe, entradaDeJornalero, montoDe, reciboDe, tramoDe } from './entrada-de-ejemplo.soporte.js';

/**
 * PL-20a: la empresa empieza en el sistema el viernes 1 de enero de 2027 y su primera planilla va del 1 al 3, dentro de
 * la semana que empezó el lunes 28 de diciembre (lo anterior se pagó fuera).
 */
const CORTA = { desde: '2027-01-01', hasta: '2027-01-03' };

describe('el séptimo en la primera semana corta del sistema', () => {
  it('paga la parte de lo que cae en el período: el asueto del 1 y el sábado son 2 de 6 días', () => {
    const recibo = reciboDe(
      entradaDeJornalero({
        periodo: CORTA,
        tramos: [tramoDe(CORTA, JORNAL_2027, [asignadoDe('jornal')])],
        novedades: diasEn('2027-01-02'),
        asuetos: [asuetoDe('2027-01-01')],
        novedadesPrevias: diasEn('2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-26'),
      }),
    );

    expect(montoDe(recibo, 'JORNAL')).toBe(12_636);
    expect(montoDe(recibo, 'ASUETO')).toBe(12_636);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(4_212);
  });
});
