import { describe, expect, it } from 'vitest';
import { agruparSuperficie, type HojaDeSuperficie } from './superficie-por-localidad-y-uso.js';
import type { FactoresDeSuperficie } from './superficie.js';
import { totalesDeRenta, type CuotaParaTotales } from './totales-de-renta.js';
import {
  contratoVigenteEn,
  mesesCompletosEntre,
  venceProntoEn,
  type ContratoParaVigencia,
} from './vigencia-de-contrato.js';

const factores: FactoresDeSuperficie = {
  metrosPorVara: 0.835905,
  varasCuadradasPorManzana: 10000,
  varasCuadradasPorCaballeria: 645816,
};

const hoja = (localidadNombre: string, uso: string | null, total: number): HojaDeSuperficie => ({
  localidadId: `id-${localidadNombre}`,
  localidadNombre,
  uso,
  totalCentesimas: total,
  utilCentesimas: total,
});

describe('agruparSuperficie', () => {
  it('agrupa por localidad y uso, suma en centésimas y cierra cada localidad con su total', () => {
    const filas = agruparSuperficie(
      [
        hoja('Sur', 'pastoreo', 698737),
        { ...hoja('Norte', 'pastoreo', 100000), utilCentesimas: 90000 },
        { ...hoja('Norte', 'pastoreo', 50000), utilCentesimas: 40000 },
        hoja('Norte', null, 10001),
      ],
      factores,
    );
    expect(filas.map((f) => [f.localidadNombre, f.uso, f.esTotal, f.parcelas])).toEqual([
      ['Norte', 'pastoreo', false, 2],
      ['Norte', 'sin_uso', false, 1],
      ['Norte', null, true, 3],
      ['Sur', 'pastoreo', false, 1],
      ['Sur', null, true, 1],
    ]);
    expect(filas[0]).toMatchObject({ totalM2: '1500.00', utilM2: '1300.00', totalHa: '0.1500' });
    expect(filas[2]?.totalM2).toBe('1600.01');
  });

  it('convierte a manzanas con el factor de la instalación: 1 mz = 6,987.37 m²', () => {
    const [fila] = agruparSuperficie([hoja('Sur', 'bosque', 698737)], factores);
    expect(fila?.totalMz).toBe('1.0000');
    expect(fila?.totalHa).toBe('0.6987');
  });

  it('sin hojas no hay filas', () => {
    expect(agruparSuperficie([], factores)).toEqual([]);
  });
});

const cuota = (extra: Partial<CuotaParaTotales>): CuotaParaTotales => ({
  lado: 'recibido',
  estado: 'pendiente',
  monto: null,
  moneda: null,
  cantidad: null,
  producto: null,
  unidadDeEspecie: null,
  ...extra,
});

describe('totalesDeRenta', () => {
  it('suma el dinero por moneda en centavos exactos y la especie por producto y unidad', () => {
    const totales = totalesDeRenta([
      cuota({ monto: '0.10', moneda: 'GTQ' }),
      cuota({ monto: '0.20', moneda: 'GTQ', estado: 'documentada' }),
      cuota({ monto: '5.00', moneda: 'USD' }),
      cuota({ cantidad: '2.500', producto: 'Maíz', unidadDeEspecie: 'quintales' }),
      cuota({ cantidad: '1.250', producto: 'Maíz', unidadDeEspecie: 'quintales', estado: 'omitida' }),
      cuota({}),
    ]);
    expect(totales).toEqual([
      { tipo: 'moneda', lado: 'recibido', etiqueta: 'GTQ', pendiente: '0.10', documentada: '0.20', omitida: '0.00' },
      { tipo: 'moneda', lado: 'recibido', etiqueta: 'USD', pendiente: '5.00', documentada: '0.00', omitida: '0.00' },
      {
        tipo: 'especie',
        lado: 'recibido',
        etiqueta: 'Maíz (quintales)',
        pendiente: '2.500',
        documentada: '0.000',
        omitida: '1.250',
      },
    ]);
  });

  it('no mezcla lo que la empresa paga con lo que cobra', () => {
    const totales = totalesDeRenta([
      cuota({ monto: '1500.00', moneda: 'GTQ' }),
      cuota({ monto: '1000.00', moneda: 'GTQ', lado: 'otorgado' }),
    ]);
    expect(totales).toMatchObject([
      { lado: 'otorgado', etiqueta: 'GTQ', pendiente: '1000.00' },
      { lado: 'recibido', etiqueta: 'GTQ', pendiente: '1500.00' },
    ]);
  });
});

const contrato = (extra: Partial<ContratoParaVigencia>): ContratoParaVigencia => ({
  estado: 'vigente',
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  ...extra,
});

describe('vigencia de un contrato', () => {
  it('rige entre su inicio y su fin, ambos incluidos, y sin fin no termina', () => {
    expect(contratoVigenteEn(contrato({}), '2026-01-01')).toBe(true);
    expect(contratoVigenteEn(contrato({}), '2026-12-31')).toBe(true);
    expect(contratoVigenteEn(contrato({}), '2027-01-01')).toBe(false);
    expect(contratoVigenteEn(contrato({}), '2025-12-31')).toBe(false);
    expect(contratoVigenteEn(contrato({ fechaDeFin: null }), '2040-01-01')).toBe(true);
  });

  it('uno terminado rigió hasta su terminación y uno anulado nunca rigió', () => {
    const terminado = contrato({ estado: 'terminado', fechaDeTerminacion: '2026-06-30' });
    expect(contratoVigenteEn(terminado, '2026-06-30')).toBe(true);
    expect(contratoVigenteEn(terminado, '2026-07-01')).toBe(false);
    expect(contratoVigenteEn(contrato({ estado: 'anulado' }), '2026-06-01')).toBe(false);
  });

  it('vence pronto dentro de 90 días, solo si sigue su curso y tiene fin', () => {
    expect(venceProntoEn(contrato({ fechaDeFin: '2026-03-31' }), '2026-01-01')).toBe(true);
    expect(venceProntoEn(contrato({ fechaDeFin: '2026-04-02' }), '2026-01-01')).toBe(false);
    expect(venceProntoEn(contrato({ fechaDeFin: null }), '2026-01-01')).toBe(false);
    expect(venceProntoEn(contrato({ estado: 'terminado', fechaDeFin: '2026-02-01' }), '2026-01-01')).toBe(false);
  });
});

describe('mesesCompletosEntre', () => {
  it('cuenta meses completos', () => {
    expect(mesesCompletosEntre('2024-02-29', '2026-02-28')).toBe(24);
    expect(mesesCompletosEntre('2026-01-31', '2026-02-27')).toBe(0);
    expect(mesesCompletosEntre('2026-05-01', '2026-01-01')).toBe(0);
  });
});
