/** El asueto que concede la empresa en el recibo: se paga sin trabajarlo y acredita la semana (ASU-EMP). */
import { describe, expect, it } from 'vitest';
import { asuetoDe, semanaDeMarzo } from './dia-de-descanso.soporte.js';
import { montoDe, reciboDe } from './entrada-de-ejemplo.soporte.js';

const SEMANA_ENTERA = [2, 3, 4, 5, 6, 7].map((dia) => asuetoDe(`2026-03-0${dia}`, { concedido: true }));

describe('el asueto que concede la empresa', () => {
  it('con la semana cerrada entera hay séptimo, como con un permiso con goce', () => {
    const recibo = reciboDe(semanaDeMarzo({ novedades: [], asuetos: SEMANA_ENTERA }));

    expect(montoDe(recibo, 'ASUETO')).toBe(6 * 12_636);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(12_636);
  });

  it('una semana con solo asuetos de ley sigue sin séptimo', () => {
    const deLey = [asuetoDe('2026-03-04')];

    const recibo = reciboDe(semanaDeMarzo({ novedades: [], asuetos: deLey }));

    expect(montoDe(recibo, 'ASUETO')).toBe(12_636);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(0);
  });

  it('un solo día concedido sin trabajo da su parte del séptimo', () => {
    const uno = [asuetoDe('2026-03-04', { concedido: true })];

    const recibo = reciboDe(semanaDeMarzo({ novedades: [], asuetos: uno }));

    expect(montoDe(recibo, 'SEPTIMO')).toBe(2_106);
  });
});
