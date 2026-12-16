import { describe, expect, it } from 'vitest';
import type { SaldoDeProvision } from '../../puertos/puertos-de-provisiones.js';
import {
  avisoDeCambioFueraDelEjercicio,
  avisoDeSaldosPorRevertir,
  avisoDeVacacionesSinCargos,
  avisosDeIndemnizacionRetenida,
} from './avisos-de-la-cuadratura.js';

const saldo = (cambios: Partial<SaldoDeProvision>): SaldoDeProvision => ({
  relacionId: 'r1',
  trabajadorId: 't1',
  terceroId: 'p1',
  tipo: 'vacaciones',
  saldoCentavos: 100_000,
  antiguedadDesde: '2024-01-01',
  fechaDeFin: null,
  causaDeFin: null,
  tipoDeContrato: 'indefinido',
  miembrosDeLaCadena: 1,
  conCargos: false,
  conFiniquito: false,
  devengadoDelPeriodoCentavos: 0,
  pagadoDelPeriodoCentavos: 0,
  ...cambios,
});

describe('avisoDeVacacionesSinCargos', () => {
  it('cuenta a quienes pasaron un año sin cargos y suma su provisión', () => {
    const avisos = avisoDeVacacionesSinCargos(
      [saldo({}), saldo({ relacionId: 'r2', saldoCentavos: 50_000 })],
      '2026-12-31',
    );

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toContain('2 trabajadores tienen');
    expect(avisos[0]).toContain('1500.00');
    expect(avisos[0]).toContain('CT art. 130');
  });

  it('no avisa por quien ya tuvo cargos, lleva menos de un año o no es de vacaciones', () => {
    const sinAviso = [
      saldo({ conCargos: true }),
      saldo({ antiguedadDesde: '2026-06-01' }),
      saldo({ tipo: 'aguinaldo' }),
    ];

    expect(avisoDeVacacionesSinCargos(sinAviso, '2026-12-31')).toEqual([]);
  });
});

describe('avisosDeIndemnizacionRetenida', () => {
  const retenida = saldo({
    tipo: 'indemnizacion',
    conFiniquito: true,
    fechaDeFin: '2026-11-30',
    causaDeFin: 'despido_injustificado',
  });

  it('dice el nombre de la persona y la causa', () => {
    const avisos = avisosDeIndemnizacionRetenida([retenida], {
      fecha: '2026-12-31',
      nombres: new Map([['p1', 'Ana Pérez']]),
    });

    expect(avisos).toEqual([expect.stringContaining('indemnización de Ana Pérez retenida: causa despido sin causa')]);
  });

  it('ignora lo que aún no terminó o ya no tiene saldo', () => {
    const datos = { fecha: '2026-12-31', nombres: new Map<string, string>() };

    expect(avisosDeIndemnizacionRetenida([{ ...retenida, fechaDeFin: '2027-01-31' }], datos)).toEqual([]);
    expect(avisosDeIndemnizacionRetenida([{ ...retenida, saldoCentavos: 0 }], datos)).toEqual([]);
  });
});

describe('avisoDeSaldosPorRevertir', () => {
  it('con el registro apagado y saldos vivos avisa que el contador los revierta', () => {
    expect(avisoDeSaldosPorRevertir([saldo({})], false)[0]).toContain('el contador debe revertirlos');
  });

  it('con el registro encendido o sin saldos no avisa', () => {
    expect(avisoDeSaldosPorRevertir([saldo({})], true)).toEqual([]);
    expect(avisoDeSaldosPorRevertir([saldo({ saldoCentavos: 0 })], false)).toEqual([]);
  });
});

describe('avisoDeCambioFueraDelEjercicio', () => {
  it('avisa del cambio que no cae el 1 de enero', () => {
    const avisos = avisoDeCambioFueraDelEjercicio(
      [{ rigeDesde: '2026-07-01', registrar: false, anterior: true }],
      '2026-12-31',
    );

    expect(avisos).toEqual([expect.stringContaining('dejaron de registrarse')]);
  });

  it('no avisa del cambio de enero, ni de otro año, ni de uno que aún no rige', () => {
    const vigencias = [
      { rigeDesde: '2026-01-01', registrar: false, anterior: true },
      { rigeDesde: '2025-07-01', registrar: true, anterior: false },
      { rigeDesde: '2026-12-01', registrar: true, anterior: false },
    ];

    expect(avisoDeCambioFueraDelEjercicio(vigencias, '2026-06-30')).toEqual([]);
  });
});
