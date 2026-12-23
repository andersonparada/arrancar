import { describe, expect, it } from 'vitest';
import {
  PorcentajeYaDevengadoEnElCiclo,
  RentaExcedeLaCosecha,
  RentaExcedeLoPactado,
  RentaRequiereCiclo,
} from './errores-de-renta-en-especie.js';
import {
  avisoDePorcentajeSobreLoEsperado,
  cosechadoEnLasParcelasDelContrato,
  exigirCicloYUnaVezPorCiclo,
  exigirPorcentajeDentroDeLaCosecha,
  revisarTopeDeRentaPorCosecha,
} from './reglas-de-renta-por-cosecha.js';
import { ciclo, contrato, politica, renta } from './reglas-de-renta.soporte.js';

describe('exigirCicloYUnaVezPorCiclo', () => {
  it('«por cosecha» y porcentaje exigen un ciclo; la bolsa no se admite', () => {
    const entrada = { politica: politica(), rentas: [], cicloId: null, conCosecha: false };

    expect(() => exigirCicloYUnaVezPorCiclo(contrato(), entrada)).toThrow(RentaRequiereCiclo);
    expect(() =>
      exigirCicloYUnaVezPorCiclo(contrato({ formaDeRenta: 'especie_porcentaje', periodicidad: 'mensual' }), entrada),
    ).toThrow(RentaRequiereCiclo);
    expect(() => exigirCicloYUnaVezPorCiclo(contrato({ periodicidad: 'mensual' }), entrada)).not.toThrow();
  });

  it('el porcentaje se devenga una vez por ciclo, salvo que se estime por mes', () => {
    const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha' });
    const entrada = { rentas: [renta()], cicloId: 'ciclo-a', conCosecha: false };

    expect(() => exigirCicloYUnaVezPorCiclo(porcentaje, { politica: politica(), ...entrada })).toThrow(
      PorcentajeYaDevengadoEnElCiclo,
    );
    expect(() =>
      exigirCicloYUnaVezPorCiclo(porcentaje, {
        politica: politica({ porcentaje: 'estimado_mensual_con_ajuste' }),
        ...entrada,
      }),
    ).not.toThrow();
    expect(() =>
      exigirCicloYUnaVezPorCiclo(porcentaje, {
        politica: politica(),
        rentas: [renta()],
        cicloId: 'ciclo-b',
        conCosecha: false,
      }),
    ).not.toThrow();
  });

  it('con cosecha registrada el porcentaje se devenga en cada corte (el tope duro cuida el total)', () => {
    const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha' });

    expect(() =>
      exigirCicloYUnaVezPorCiclo(porcentaje, {
        politica: politica(),
        rentas: [renta()],
        cicloId: 'ciclo-a',
        conCosecha: true,
      }),
    ).not.toThrow();
  });
});

describe('revisarTopeDeRentaPorCosecha', () => {
  const traslapado = renta({ cicloId: 'ciclo-b', desde: '2026-09-01', hasta: '2026-12-31', cantidad: '70' });
  const ajeno = renta({ cicloId: 'ciclo-c', desde: '2027-02-01', hasta: '2027-06-30', cantidad: '70' });
  const entrada = { ciclo: ciclo(), cantidad: '40', rentas: [traslapado, ajeno] };

  it('por temporada suma los ciclos que se traslapan y no pasa de lo pactado', () => {
    expect(() => revisarTopeDeRentaPorCosecha(contrato(), { politica: politica(), ...entrada })).toThrow(
      RentaExcedeLoPactado,
    );
    expect(() =>
      revisarTopeDeRentaPorCosecha(contrato(), { politica: politica(), ...entrada, cantidad: '30' }),
    ).not.toThrow();
  });

  it('por ciclo solo cuenta el ciclo, y sin tope solo avisa', () => {
    expect(
      revisarTopeDeRentaPorCosecha(contrato(), { politica: politica({ topePorCosecha: 'por_ciclo' }), ...entrada }),
    ).toEqual([]);
    const avisos = revisarTopeDeRentaPorCosecha(contrato(), {
      politica: politica({ topePorCosecha: 'sin_tope_con_aviso' }),
      ...entrada,
    });
    expect(avisos).toEqual([expect.objectContaining({ codigo: 'renta_por_cosecha_sobre_lo_pactado' })]);
  });

  it('no aplica a la renta periódica ni al porcentaje', () => {
    const mensual = contrato({ periodicidad: 'mensual' });
    expect(revisarTopeDeRentaPorCosecha(mensual, { politica: politica(), ...entrada, cantidad: '999' })).toEqual([]);
  });
});

describe('avisoDePorcentajeSobreLoEsperado', () => {
  const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '25.00' });

  it('avisa si pasa del % de la producción esperada, sin bloquear', () => {
    const base = { rentas: [], ciclo: ciclo({ produccionEsperada: '400.0000' }) };

    expect(avisoDePorcentajeSobreLoEsperado(porcentaje, { ...base, cantidad: '100' })).toEqual([]);
    expect(avisoDePorcentajeSobreLoEsperado(porcentaje, { ...base, cantidad: '100.0001' })).toEqual([
      expect.objectContaining({ codigo: 'renta_sobre_lo_esperado' }),
    ]);
  });

  it('sin producción esperada no hay con qué comparar', () => {
    expect(avisoDePorcentajeSobreLoEsperado(porcentaje, { rentas: [], ciclo: ciclo(), cantidad: '999' })).toEqual([]);
  });
});

describe('exigirPorcentajeDentroDeLaCosecha (tope duro)', () => {
  const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '25.00' });
  const conCosecha = ciclo({ cosechado: '400.0000', produccionEsperada: '9999.0000' });

  it('deja devengar hasta el % de lo cosechado y rechaza lo que pase, contando lo ya devengado', () => {
    const previa = renta({ cantidad: '60' });

    expect(() =>
      exigirPorcentajeDentroDeLaCosecha(porcentaje, {
        politica: politica(),
        rentas: [previa],
        ciclo: conCosecha,
        cantidad: '40',
      }),
    ).not.toThrow();
    expect(() =>
      exigirPorcentajeDentroDeLaCosecha(porcentaje, {
        politica: politica(),
        rentas: [previa],
        ciclo: conCosecha,
        cantidad: '40.0001',
      }),
    ).toThrow(RentaExcedeLaCosecha);
  });

  it('sin cosecha en el ciclo no bloquea (rige el aviso contra lo esperado) y no aplica a otras formas de renta', () => {
    const entrada = { politica: politica(), rentas: [], cantidad: '999' };

    expect(() => exigirPorcentajeDentroDeLaCosecha(porcentaje, { ...entrada, ciclo: ciclo() })).not.toThrow();
    expect(() => exigirPorcentajeDentroDeLaCosecha(contrato(), { ...entrada, ciclo: conCosecha })).not.toThrow();
  });

  it('con la renta estimada por mes el tope contra la cosecha real no rige (va en el cierre)', () => {
    const estimada = politica({ porcentaje: 'estimado_mensual_con_ajuste' });

    expect(() =>
      exigirPorcentajeDentroDeLaCosecha(porcentaje, {
        politica: estimada,
        rentas: [renta({ cantidad: '90' })],
        ciclo: conCosecha,
        cantidad: '50',
      }),
    ).not.toThrow();
  });

  it('con cosecha el aviso contra la producción esperada ya no sale', () => {
    expect(avisoDePorcentajeSobreLoEsperado(porcentaje, { rentas: [], ciclo: conCosecha, cantidad: '999' })).toEqual(
      [],
    );
  });
});

describe('cosechadoEnLasParcelasDelContrato', () => {
  const parcelas = [
    { parcelaId: 'p1', areaSembradaCentesimas: 3000 },
    { parcelaId: 'p3', areaSembradaCentesimas: 1000 },
  ];

  const vida = { desde: '2026-05-01', hasta: null };

  it('toma la parte del área del ciclo que ocupan las parcelas del contrato', () => {
    expect(cosechadoEnLasParcelasDelContrato('400.0000', { contrato: contrato(), parcelas, vida })).toBe('300.0000');
  });

  it('nulo si no hay cosechas, y todo si el ciclo no tiene área sembrada', () => {
    expect(cosechadoEnLasParcelasDelContrato(null, { contrato: contrato(), parcelas, vida })).toBeNull();
    expect(
      cosechadoEnLasParcelasDelContrato('400.0000', {
        contrato: contrato(),
        vida,
        parcelas: [{ parcelaId: 'p1', areaSembradaCentesimas: 0 }],
      }),
    ).toBe('400.0000');
  });

  it('no cuenta la parcela en que el contrato solo mandó antes de la siembra', () => {
    const antes = contrato({ cubiertas: [{ parcelaId: 'p1', desde: '2026-01-01', hasta: '2026-04-30' }] });

    expect(cosechadoEnLasParcelasDelContrato('400.0000', { contrato: antes, parcelas, vida })).toBe('0.0000');
  });
});
