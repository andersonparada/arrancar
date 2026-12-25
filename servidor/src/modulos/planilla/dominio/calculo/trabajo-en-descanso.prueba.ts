import { describe, expect, it } from 'vitest';
import { diasDeJornal, entradaDeJornalero, montoDe, novedadDe, reciboDe } from './entrada-de-ejemplo.soporte.js';

/** PL-ASU: el domingo 8 de marzo trabajado por quien ya trabajó de lunes a sábado con jornal de Q130. */
const domingo = (cambios: { precio?: string | null } = {}) =>
  novedadDe({
    fecha: '2026-03-08',
    clase: 'horas_en_descanso_o_asueto',
    conceptoId: 'trabajo_en_descanso_o_asueto',
    cantidad: '8.00',
    ...cambios,
  });

const semana = (extra: ReturnType<typeof domingo>[]) => {
  const jornales = diasDeJornal(6);
  const entrada = entradaDeJornalero({ novedades: [...jornales, ...extra] });
  return reciboDe({
    ...entrada,
    tramos: entrada.tramos.map((tramo) => ({
      ...tramo,
      condicion: { ...tramo.condicion, salarioBase: 13_000 },
      asignados: tramo.asignados.filter(({ concepto }) => concepto.claveDeSistema !== 'jornal'),
    })),
  });
};

describe('motor: trabajo en descanso o asueto (CT art. 128)', () => {
  it('caso 29: paga Q195.00 además del séptimo, sin otro día ni otra bonificación', () => {
    const sin = semana([]);
    const con = semana([domingo()]);

    expect(montoDe(con, 'TRAB_DESCANSO')).toBe(19_500);
    expect([con.diasLaborados, con.diasPagados]).toEqual([sin.diasLaborados, sin.diasPagados]);
    expect(montoDe(con, 'BONIF_INCENTIVO')).toBe(montoDe(sin, 'BONIF_INCENTIVO'));
    expect(montoDe(con, 'JORNAL')).toBe(montoDe(sin, 'JORNAL'));
  });

  it('anota el precio de la hora sin recargo aunque salga del jornal y no se haya escrito ninguno', () => {
    const linea = semana([domingo()]).lineas.find(({ codigo }) => codigo === 'TRAB_DESCANSO');

    expect(linea?.valor).toBe('16.2500');
  });

  it('entra en la base del séptimo de su semana: (6 × Q130 + Q195) ÷ 6', () => {
    expect(montoDe(semana([]), 'SEPTIMO')).toBe(13_000);
    expect(montoDe(semana([domingo()]), 'SEPTIMO')).toBe(16_250);
  });

  it('el precio guardado manda cuando pasa de la hora del jornal', () => {
    expect(montoDe(semana([domingo({ precio: '45.0000' })]), 'TRAB_DESCANSO')).toBe(54_000);
  });
});
