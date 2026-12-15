import { describe, expect, it } from 'vitest';
import { cerrar, exigirFueraDelCierre, reabrir } from './cierre.js';
import { FechaDeCierreInvalida, MotivoDeReaperturaInvalido, PeriodoCerradoEnGanaderia } from './errores-de-cierre.js';

describe('exigirFueraDelCierre', () => {
  it('no rechaza nada si no hay cierre', () => {
    expect(() => exigirFueraDelCierre(['2020-01-01'], null)).not.toThrow();
  });

  it('rechaza una fecha igual o anterior al cierre y deja pasar la posterior', () => {
    expect(() => exigirFueraDelCierre(['2026-06-30'], '2026-06-30')).toThrow(PeriodoCerradoEnGanaderia);
    expect(() => exigirFueraDelCierre(['2026-07-01'], '2026-06-30')).not.toThrow();
  });

  it('rechaza si cualquiera de las fechas está cerrada y ignora las nulas', () => {
    expect(() => exigirFueraDelCierre(['2026-08-01', '2026-05-01'], '2026-06-30')).toThrow(PeriodoCerradoEnGanaderia);
    expect(() => exigirFueraDelCierre([null, '2026-08-01'], '2026-06-30')).not.toThrow();
  });
});

describe('cerrar', () => {
  it('cierra hasta una fecha posterior a la vigente', () => {
    expect(cerrar({ vigente: '2026-06-30', fecha: '2026-12-31', hoy: '2027-01-02' })).toEqual({
      accion: 'cerrar',
      cerradoHasta: '2026-12-31',
      motivo: null,
    });
  });

  it('rechaza una fecha futura, la igual o la anterior a la vigente', () => {
    const hoy = '2026-12-09';
    expect(() => cerrar({ vigente: null, fecha: '2026-12-10', hoy })).toThrow(FechaDeCierreInvalida);
    expect(() => cerrar({ vigente: '2026-06-30', fecha: '2026-06-30', hoy })).toThrow(FechaDeCierreInvalida);
    expect(() => cerrar({ vigente: '2026-06-30', fecha: '2026-01-31', hoy })).toThrow(FechaDeCierreInvalida);
  });
});

describe('reabrir', () => {
  const motivo = 'Corregir un parto mal fechado';

  it('mueve el cierre hacia atrás con su motivo recortado', () => {
    expect(reabrir({ vigente: '2026-12-31', fecha: '2026-06-30', motivo: `  ${motivo} ` })).toEqual({
      accion: 'reabrir',
      cerradoHasta: '2026-06-30',
      motivo,
    });
  });

  it('rechaza si no hay cierre o la fecha no es anterior', () => {
    expect(() => reabrir({ vigente: null, fecha: '2026-06-30', motivo })).toThrow(FechaDeCierreInvalida);
    expect(() => reabrir({ vigente: '2026-06-30', fecha: '2026-06-30', motivo })).toThrow(FechaDeCierreInvalida);
  });

  it('exige un motivo de 10 a 300 caracteres', () => {
    const base = { vigente: '2026-12-31', fecha: '2026-06-30' };
    expect(() => reabrir({ ...base, motivo: 'corto' })).toThrow(MotivoDeReaperturaInvalido);
    expect(() => reabrir({ ...base, motivo: 'x'.repeat(301) })).toThrow(MotivoDeReaperturaInvalido);
  });
});
