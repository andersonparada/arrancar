import { describe, expect, it } from 'vitest';
import { filtroDeLaConsulta, filtrosDeLaRuta, filtrosPorOmision } from './filtros-de-movimientos';

describe('filtros de movimientos por omisión', () => {
  it('van del primer día del mes actual a hoy', () => {
    expect(filtrosPorOmision(null, new Date(2026, 8, 27))).toEqual({
      cuentaBancariaId: null,
      desde: '2026-09-01',
      hasta: '2026-09-27',
      conceptoId: null,
    });
  });

  it('completan los dos dígitos del mes y del día', () => {
    expect(filtrosPorOmision(null, new Date(2026, 0, 5))).toEqual({
      cuentaBancariaId: null,
      desde: '2026-01-01',
      hasta: '2026-01-05',
      conceptoId: null,
    });
  });

  it('arrancan filtrados por la cuenta que llegó en la ruta', () => {
    expect(filtrosPorOmision('cuenta-1', new Date(2026, 8, 27)).cuentaBancariaId).toBe('cuenta-1');
  });
});

describe('filtros que llegan en la ruta', () => {
  const hoy = new Date(2026, 8, 27);

  it('toman la cuenta y el rango, y un `desde` vacío es desde siempre', () => {
    expect(filtrosDeLaRuta({ cuenta: 'c1', desde: '', hasta: '2026-03-31' }, hoy)).toMatchObject({
      cuentaBancariaId: 'c1',
      desde: '',
      hasta: '2026-03-31',
    });
  });

  it('ignoran lo que no es una fecha', () => {
    expect(filtrosDeLaRuta({ desde: 'ayer', hasta: '' }, hoy)).toEqual(filtrosPorOmision(null, hoy));
  });
});

describe('filtro de movimientos para el servidor', () => {
  it('manda solo lo que se eligió', () => {
    expect(filtroDeLaConsulta({ cuentaBancariaId: null, desde: '', hasta: '', conceptoId: null })).toEqual({
      cuentaBancariaId: undefined,
      desde: undefined,
      hasta: undefined,
      conceptoId: undefined,
    });
  });

  it('manda el concepto cuando se eligió uno', () => {
    const filtros = { cuentaBancariaId: null, desde: '', hasta: '', conceptoId: 'concepto-1' };

    expect(filtroDeLaConsulta(filtros).conceptoId).toBe('concepto-1');
  });

  it('manda la cuenta y las fechas cuando se eligieron', () => {
    expect(
      filtroDeLaConsulta({ cuentaBancariaId: 'cuenta-1', desde: '2026-09-01', hasta: '2026-09-27', conceptoId: null }),
    ).toEqual({
      cuentaBancariaId: 'cuenta-1',
      desde: '2026-09-01',
      hasta: '2026-09-27',
      conceptoId: undefined,
    });
  });
});
