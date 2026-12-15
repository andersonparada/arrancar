import { describe, expect, it } from 'vitest';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import {
  ArticuloDeRentaDistinto,
  PorcentajeYaDevengadoEnElCiclo,
  RentaExcedeLaCosecha,
  RentaExcedeLoPactado,
  RentaMezclaCicloYBolsa,
  RentaRequiereCiclo,
} from './errores-de-renta-en-especie.js';
import type { PoliticaDeRenta } from './politica-de-renta.js';
import { avisoDeUnidadDistinta, revisarArticuloDeRenta } from './reglas-de-articulo-de-renta.js';
import {
  avisoDePorcentajeSobreLoEsperado,
  cosechadoEnLasParcelasDelContrato,
  exigirCicloYUnaVezPorCiclo,
  exigirPorcentajeDentroDeLaCosecha,
  revisarTopeDeRentaPorCosecha,
} from './reglas-de-renta-por-cosecha.js';
import {
  motivoFueraDeLaVida,
  revisarMezclaDeDestinos,
  type CicloDeRenta,
  type RentaDelContrato,
} from './vida-de-renta.js';

const politica = (cambios: Partial<PoliticaDeRenta> = {}): PoliticaDeRenta => ({
  fechaContable: 'ultimo_dia',
  topePorCosecha: 'por_temporada',
  porcentaje: 'a_la_cosecha',
  fueraDeLaVidaDelCiclo: 'bloquear',
  articuloDistinto: 'avisar',
  ...cambios,
});

const contrato = (cambios: Partial<ContratoDeRenta> = {}): ContratoDeRenta => ({
  contratoId: 'c1',
  numero: 1,
  localidadId: 'loc',
  lado: 'recibido',
  clase: 'arrendamiento',
  estado: 'vigente',
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'por_cosecha',
  producto: 'maíz',
  unidadDeEspecie: 'quintal',
  cantidadPorPeriodo: '100',
  porcentajeDeCosecha: null,
  fechaDeInicio: '2026-01-01',
  fechaDeFin: null,
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  parcelaIds: ['p1', 'p2'],
  ...cambios,
});

const ciclo = (cambios: Partial<CicloDeRenta> = {}): CicloDeRenta => ({
  cicloId: 'ciclo-a',
  parcelas: ['p1'],
  desde: '2026-05-01',
  hasta: '2026-10-31',
  cierre: null,
  primerCosto: null,
  produccionEsperada: null,
  cosechado: null,
  ...cambios,
});

const renta = (cambios: Partial<RentaDelContrato> = {}): RentaDelContrato => ({
  cicloId: 'ciclo-a',
  mes: '2026-06-01',
  cantidad: '40',
  articuloId: 'maiz',
  desde: '2026-05-01',
  hasta: '2026-10-31',
  parcelasDelCiclo: ['p1'],
  ...cambios,
});

describe('exigirCicloYUnaVezPorCiclo', () => {
  it('«por cosecha» y porcentaje exigen un ciclo; la bolsa no se admite', () => {
    const entrada = { politica: politica(), rentas: [], cicloId: null };

    expect(() => exigirCicloYUnaVezPorCiclo(contrato(), entrada)).toThrow(RentaRequiereCiclo);
    expect(() =>
      exigirCicloYUnaVezPorCiclo(contrato({ formaDeRenta: 'especie_porcentaje', periodicidad: 'mensual' }), entrada),
    ).toThrow(RentaRequiereCiclo);
    expect(() => exigirCicloYUnaVezPorCiclo(contrato({ periodicidad: 'mensual' }), entrada)).not.toThrow();
  });

  it('el porcentaje se devenga una vez por ciclo, salvo que se estime por mes', () => {
    const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', periodicidad: 'por_cosecha' });
    const entrada = { rentas: [renta()], cicloId: 'ciclo-a' };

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
      exigirCicloYUnaVezPorCiclo(porcentaje, { politica: politica(), rentas: [renta()], cicloId: 'ciclo-b' }),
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
      exigirPorcentajeDentroDeLaCosecha(porcentaje, { rentas: [previa], ciclo: conCosecha, cantidad: '40' }),
    ).not.toThrow();
    expect(() =>
      exigirPorcentajeDentroDeLaCosecha(porcentaje, { rentas: [previa], ciclo: conCosecha, cantidad: '40.0001' }),
    ).toThrow(RentaExcedeLaCosecha);
  });

  it('sin cosecha en el ciclo no bloquea (rige el aviso contra lo esperado) y no aplica a otras formas de renta', () => {
    const entrada = { rentas: [], cantidad: '999' };

    expect(() => exigirPorcentajeDentroDeLaCosecha(porcentaje, { ...entrada, ciclo: ciclo() })).not.toThrow();
    expect(() => exigirPorcentajeDentroDeLaCosecha(contrato(), { ...entrada, ciclo: conCosecha })).not.toThrow();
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

  it('toma la parte del área del ciclo que ocupan las parcelas del contrato', () => {
    expect(cosechadoEnLasParcelasDelContrato('400.0000', { contrato: contrato(), parcelas })).toBe('300.0000');
  });

  it('nulo si no hay cosechas, y todo si el ciclo no tiene área sembrada', () => {
    expect(cosechadoEnLasParcelasDelContrato(null, { contrato: contrato(), parcelas })).toBeNull();
    expect(
      cosechadoEnLasParcelasDelContrato('400.0000', {
        contrato: contrato(),
        parcelas: [{ parcelaId: 'p1', areaSembradaCentesimas: 0 }],
      }),
    ).toBe('400.0000');
  });
});

describe('motivoFueraDeLaVida', () => {
  const hoy = '2026-09-15';

  it('el mes cae entre el más temprano (siembra o primer costo) y el cierre o el mes de hoy', () => {
    expect(motivoFueraDeLaVida(ciclo(), { mes: '2026-05-01', hoy })).toBeNull();
    expect(motivoFueraDeLaVida(ciclo(), { mes: '2026-04-01', hoy })).toMatch(/empezó/);
    expect(motivoFueraDeLaVida(ciclo({ primerCosto: '2026-03-10' }), { mes: '2026-03-01', hoy })).toBeNull();
    expect(motivoFueraDeLaVida(ciclo({ cierre: '2026-08-31' }), { mes: '2026-09-01', hoy })).toMatch(/cerró/);
    expect(motivoFueraDeLaVida(ciclo({ cierre: '2026-08-31' }), { mes: '2026-08-01', hoy })).toBeNull();
  });
});

describe('revisarMezclaDeDestinos', () => {
  const mes = '2026-06-01';
  const bolsa = renta({ cicloId: null, parcelasDelCiclo: [], desde: null, hasta: null });

  it('no se mezclan ciclos y bolsa si los ciclos ocupan todas las parcelas', () => {
    const cicloTodas = ciclo({ parcelas: ['p1', 'p2'] });

    expect(() => revisarMezclaDeDestinos(contrato(), { rentas: [bolsa], mes, cicloDestino: cicloTodas })).toThrow(
      RentaMezclaCicloYBolsa,
    );
    const enCiclos = [renta({ parcelasDelCiclo: ['p1', 'p2'] })];
    expect(() => revisarMezclaDeDestinos(contrato(), { rentas: enCiclos, mes, cicloDestino: null })).toThrow(
      RentaMezclaCicloYBolsa,
    );
  });

  it('si ocupan solo algunas, se permite con aviso; sin mezcla no hay nada', () => {
    const avisos = revisarMezclaDeDestinos(contrato(), { rentas: [bolsa], mes, cicloDestino: ciclo() });

    expect(avisos).toEqual([expect.objectContaining({ codigo: 'renta_mezcla_ciclo_y_bolsa' })]);
    expect(revisarMezclaDeDestinos(contrato(), { rentas: [renta()], mes, cicloDestino: ciclo() })).toEqual([]);
    expect(revisarMezclaDeDestinos(contrato(), { rentas: [bolsa], mes: '2026-07-01', cicloDestino: ciclo() })).toEqual(
      [],
    );
  });
});

describe('el artículo y la unidad de la renta', () => {
  const entrada = { politica: politica(), rentas: [renta()], articuloId: 'frijol' };

  it('un artículo distinto hay que confirmarlo; con la empresa en «bloquear», nunca', () => {
    expect(revisarArticuloDeRenta({ ...entrada, articuloId: 'maiz' }, false)).toEqual([]);
    expect(() => revisarArticuloDeRenta(entrada, false)).toThrow(ArticuloDeRentaDistinto);
    expect(revisarArticuloDeRenta(entrada, true)).toEqual([
      expect.objectContaining({ codigo: 'articulo_de_renta_distinto' }),
    ]);
    const bloqueando = { ...entrada, politica: politica({ articuloDistinto: 'bloquear' }) };
    expect(() => revisarArticuloDeRenta(bloqueando, true)).toThrow(/no lo permite/);
  });

  it('se compara con la renta vigente más reciente: tras confirmar un cambio, el artículo nuevo ya no pide confirmar', () => {
    const rentas = [
      renta({ mes: '2026-01-01', articuloId: 'maiz' }),
      renta({ mes: '2026-02-01', articuloId: 'frijol' }),
    ];

    expect(revisarArticuloDeRenta({ ...entrada, rentas }, false)).toEqual([]);
    expect(() => revisarArticuloDeRenta({ ...entrada, rentas, articuloId: 'maiz' }, false)).toThrow(
      ArticuloDeRentaDistinto,
    );
  });

  it('la unidad que no coincide con el texto del contrato solo avisa; nombre o símbolo, sin tildes ni mayúsculas', () => {
    const quintal = { nombre: 'Quintal', simbolo: 'qq' };

    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'QUINTAL' }), quintal)).toEqual([]);
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'qq' }), quintal)).toEqual([]);
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'arroba' }), quintal)).toEqual([
      expect.objectContaining({ codigo: 'unidad_de_renta_distinta' }),
    ]);
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: null }), quintal)).toEqual([]);
  });
});
