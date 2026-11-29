import { describe, expect, it } from 'vitest';
import { agruparPorAntiguedad, diasDeAntiguedad, tramoDe } from './antiguedad-de-retenciones.js';
import { avanceDelLimiteAnual } from './avance-del-limite-anual.js';
import { debitoDelRango } from './debito-del-rango.js';
import type { DebitoDelMes, RetencionSinConstancia } from './filas-de-reportes.js';
import {
  anioDelReporte,
  fechaDeCorte,
  mesesDelRango,
  ParametroDeReporteInvalido,
  rangoDePeriodos,
} from './rango-de-periodos.js';

describe('rango de períodos', () => {
  it('lleva el rango al primer día de cada mes y lista todos los meses, también al cruzar el año', () => {
    const rango = rangoDePeriodos('2025-11', '2026-02');

    expect(rango).toEqual({ desde: '2025-11-01', hasta: '2026-02-01' });
    expect(mesesDelRango(rango)).toEqual(['2025-11-01', '2025-12-01', '2026-01-01', '2026-02-01']);
  });

  it('rechaza un rango al revés, de más de 24 meses o con el mes mal escrito', () => {
    expect(() => rangoDePeriodos('2026-03', '2026-01')).toThrow(ParametroDeReporteInvalido);
    expect(() => rangoDePeriodos('2024-01', '2026-01')).toThrow('hasta 24 meses');
    expect(() => rangoDePeriodos('2026-13', '2026-14')).toThrow('"desde" como AAAA-MM');
    expect(() => rangoDePeriodos(undefined, '2026-01')).toThrow(ParametroDeReporteInvalido);
    expect(rangoDePeriodos('2025-02', '2027-01').hasta).toBe('2027-01-01');
  });

  it('el corte y el año toman hoy si no se piden y rechazan lo mal escrito', () => {
    expect(fechaDeCorte(undefined, '2026-11-29')).toBe('2026-11-29');
    expect(fechaDeCorte('2026-10-31', '2026-11-29')).toBe('2026-10-31');
    expect(() => fechaDeCorte('31/10/2026', '2026-11-29')).toThrow(ParametroDeReporteInvalido);
    expect(anioDelReporte(undefined, '2026-11-29')).toBe(2026);
    expect(anioDelReporte('2025', '2026-11-29')).toBe(2025);
    expect(() => anioDelReporte('25', '2026-11-29')).toThrow(ParametroDeReporteInvalido);
  });
});

describe('débito fiscal por mes', () => {
  const mes = (cambios: Partial<DebitoDelMes>): DebitoDelMes => ({
    periodo: '2026-01-01',
    bienes: 0,
    servicios: 0,
    exentoYNoAfecto: 0,
    exportacion: 0,
    debitoDeFacturas: 0,
    debitoDeNotasDeDebito: 0,
    debitoDeNotasDeCredito: 0,
    debitoFiscal: 0,
    ...cambios,
  });

  it('suma facturas y notas de débito, resta las de crédito y deja los meses sin ventas en cero', () => {
    const meses = debitoDelRango({ desde: '2026-01-01', hasta: '2026-03-01' }, [
      mes({
        periodo: '2026-01-01',
        debitoDeFacturas: 12_000,
        debitoDeNotasDeDebito: 600,
        debitoDeNotasDeCredito: -1_200,
      }),
      mes({ periodo: '2026-03-01', debitoDeFacturas: 500 }),
    ]);

    expect(meses.map((m) => [m.periodo, m.debitoFiscal])).toEqual([
      ['2026-01-01', 11_400],
      ['2026-02-01', 0],
      ['2026-03-01', 500],
    ]);
  });
});

describe('antigüedad de las retenciones descontadas sin constancia', () => {
  const fila = (clienteId: string, descontadaEn: string, monto: number): RetencionSinConstancia => ({
    clienteId,
    cliente: `Cliente ${clienteId}`,
    nitDelCliente: null,
    descontadaEn,
    monto,
  });

  it('cuenta los días hasta el corte y reparte en los tramos de 30, 60 y 90 días', () => {
    expect(diasDeAntiguedad('2026-10-30', '2026-11-29')).toBe(30);
    expect(diasDeAntiguedad('2026-12-01', '2026-11-29')).toBe(0);
    expect([0, 30, 31, 60, 61, 90, 91].map(tramoDe)).toEqual([0, 0, 1, 1, 2, 2, 3]);
  });

  it('agrupa por cliente con su tramo y su fecha más antigua, y pone primero al más atrasado', () => {
    const clientes = agruparPorAntiguedad(
      [
        fila('A', '2026-11-20', 1_000),
        fila('B', '2026-06-01', 5_000),
        fila('A', '2026-09-15', 2_500),
        fila('A', '2026-11-25', 300),
      ],
      '2026-11-29',
    );

    expect(clientes.map((c) => c.clienteId)).toEqual(['B', 'A']);
    expect(clientes[0]).toMatchObject({ cantidad: 1, total: 5_000, porTramo: [0, 0, 0, 5_000] });
    expect(clientes[1]).toMatchObject({
      cantidad: 3,
      total: 3_800,
      porTramo: [1_300, 0, 2_500, 0],
      masAntiguaDesde: '2026-09-15',
      diasDeLaMasAntigua: 75,
    });
  });
});

describe('avance del límite anual del pequeño contribuyente', () => {
  it('acumula mes a mes, saca el porcentaje y avisa al pasar el 80 % y el 100 %', () => {
    const ventas = new Map([
      ['2026-01-01', 40_000_00],
      ['2026-02-01', 45_000_00],
      ['2026-04-01', 20_000_00],
    ]);

    const meses = avanceDelLimiteAnual(2026, ventas, 100_000_00);

    expect(meses).toHaveLength(12);
    expect(meses[0]).toMatchObject({ acumulado: 40_000_00, porcentajeDelLimite: '40.00', aviso: null });
    expect(meses[1]).toMatchObject({ acumulado: 85_000_00, porcentajeDelLimite: '85.00' });
    expect(meses[1]!.aviso).toContain('80 %');
    expect(meses[2]).toMatchObject({ ventas: 0, acumulado: 85_000_00 });
    expect(meses[3]!.aviso).toContain('pasaron del límite');
    expect(meses[11]!.acumulado).toBe(105_000_00);
  });

  it('sin límite configurado no hay porcentaje ni aviso', () => {
    const meses = avanceDelLimiteAnual(2026, new Map([['2026-01-01', 9_000_000]]), null);

    expect(meses[0]).toMatchObject({ acumulado: 9_000_000, porcentajeDelLimite: null, aviso: null });
  });
});
