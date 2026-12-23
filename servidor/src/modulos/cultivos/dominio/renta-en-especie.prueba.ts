import { describe, expect, it } from 'vitest';
import { avisosDeRentaEnEspecie } from './aviso-de-renta-en-especie.js';
import { AsignacionInvalida } from './errores-de-asignaciones.js';
import {
  CicloConRentaEnEspecie,
  ContratoSinRentaEnEspecie,
  RentaExcedeLoPactado,
  RentaFueraDelContrato,
} from './errores-de-renta-en-especie.js';
import { exigirMesYaEmpezado, exigirRentaValida, montoDeRentaEnCentavos, primerDiaDelMes } from './renta-en-especie.js';
import { periodoDeRenta } from './periodo-de-renta.js';
import {
  exigirContratoDeRenta,
  exigirDentroDeLoPactado,
  exigirParcelaDelContrato,
} from './reglas-de-renta-en-especie.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';

describe('montoDeRentaEnCentavos', () => {
  it('multiplica cantidad por valor de mercado sin punto flotante', () => {
    expect(montoDeRentaEnCentavos('10', '250.50')).toBe(250_500);
    expect(montoDeRentaEnCentavos('0.1', '0.2')).toBe(2);
    expect(montoDeRentaEnCentavos('2.5000', '3.333333')).toBe(833);
  });

  it('redondea el centavo hacia arriba en la mitad', () => {
    expect(montoDeRentaEnCentavos('1', '0.005')).toBe(1);
    expect(montoDeRentaEnCentavos('1', '0.015')).toBe(2);
    expect(montoDeRentaEnCentavos('3', '0.004999')).toBe(1);
  });

  it('rechaza números mal escritos, con más decimales de los permitidos o que no llegan a un centavo', () => {
    expect(() => montoDeRentaEnCentavos('1,5', '2')).toThrow(AsignacionInvalida);
    expect(() => montoDeRentaEnCentavos('1.00001', '2')).toThrow(AsignacionInvalida);
    expect(() => montoDeRentaEnCentavos('-1', '2')).toThrow(AsignacionInvalida);
    expect(() => montoDeRentaEnCentavos('1', '0.000001')).toThrow(AsignacionInvalida);
    expect(() => montoDeRentaEnCentavos('0', '10')).toThrow(AsignacionInvalida);
  });
});

describe('exigirRentaValida y primerDiaDelMes', () => {
  const renta = {
    contratoId: 'c',
    mes: '2026-05-01',
    cantidad: '10',
    articuloId: 'a',
    valorUnitario: '250',
    arrendadorTerceroId: null,
    formaDeRenta: 'especie_cantidad',
    periodicidad: 'mensual',
    porcentajeDeCosecha: null,
    unidad: 'quintal',
    unidadId: null,
    unaVezPorCiclo: false,
  };

  it('el mes es el día uno de un mes real', () => {
    expect(primerDiaDelMes('2026-05-17')).toBe('2026-05-01');
    expect(() => exigirRentaValida(renta, null)).not.toThrow();
    expect(() => exigirRentaValida({ ...renta, mes: '2026-05-02' }, null)).toThrow(AsignacionInvalida);
    expect(() => exigirRentaValida({ ...renta, mes: '2026-13-01' }, null)).toThrow(AsignacionInvalida);
  });
});

const contrato = (cambios: Partial<ContratoDeRenta> = {}): ContratoDeRenta => ({
  contratoId: 'c1',
  numero: 3,
  localidadId: 'loc',
  lado: 'recibido',
  contraparteTerceroId: 'tercero-arrendador',
  clase: 'arrendamiento',
  estado: 'vigente',
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  producto: 'maíz',
  unidadDeEspecie: 'quintal',
  articuloId: null,
  unidadDeEspecieId: null,
  cantidadPorPeriodo: '10',
  porcentajeDeCosecha: null,
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  contraparte: 'Juan Pérez',
  parcelaIds: ['p1'],
  cubiertas: [],
  divisiones: [],
  ...cambios,
});

const destino = { localidadId: 'loc', parcelasDelCiclo: ['p1', 'p2'] };

describe('exigirContratoDeRenta', () => {
  it('acepta un ciclo sembrado en una división de la parcela del contrato', () => {
    const division = { parcelaId: 'p2', nombre: 'Lote 2', madreId: 'p9', activa: true, superficieUtilM2: null };
    const delTerreno = contrato({ parcelaIds: ['p9'], divisiones: [{ ...division, madreSuperficieUtilM2: null }] });

    expect(() => exigirContratoDeRenta(delTerreno, { mes: '2026-05-01', destino })).not.toThrow();
  });

  it('acepta un contrato recibido en especie, vigente ese mes, sobre una parcela del ciclo', () => {
    expect(() => exigirContratoDeRenta(contrato(), { mes: '2026-05-01', destino })).not.toThrow();
    expect(() =>
      exigirContratoDeRenta(contrato({ formaDeRenta: 'especie_porcentaje' }), { mes: '2026-05-01', destino }),
    ).not.toThrow();
  });

  it.each([
    ['otorgado', { lado: 'otorgado' }],
    ['en dinero', { formaDeRenta: 'dinero' }],
    ['sin renta', { formaDeRenta: null }],
    ['de aparcería (la parte del dueño no es costo)', { clase: 'aparceria' }],
    ['anulado', { estado: 'anulado' }],
    ['que empieza después', { fechaDeInicio: '2026-06-01' }],
    ['que terminó antes', { fechaDeFin: '2026-04-30' }],
    ['terminado antes de tiempo', { estado: 'terminado', fechaDeFin: '2027-12-31', fechaDeTerminacion: '2026-04-30' }],
  ])('rechaza un contrato %s', (_nombre, cambios) => {
    expect(() => exigirContratoDeRenta(contrato(cambios), { mes: '2026-05-01', destino })).toThrow(
      ContratoSinRentaEnEspecie,
    );
  });

  it('un contrato indefinido o terminado después de ese mes sirve', () => {
    expect(() => exigirContratoDeRenta(contrato({ fechaDeFin: null }), { mes: '2030-01-01', destino })).not.toThrow();
  });

  it('rechaza otra localidad y un ciclo que no ocupa las parcelas del contrato; la bolsa no pide parcelas', () => {
    const otraLocalidad = { ...destino, localidadId: 'otra' };
    const otrasParcelas = { ...destino, parcelasDelCiclo: ['p9'] };
    expect(() => exigirContratoDeRenta(contrato(), { mes: '2026-05-01', destino: otraLocalidad })).toThrow(
      RentaFueraDelContrato,
    );
    expect(() => exigirContratoDeRenta(contrato(), { mes: '2026-05-01', destino: otrasParcelas })).toThrow(
      RentaFueraDelContrato,
    );
    expect(() =>
      exigirContratoDeRenta(contrato(), { mes: '2026-05-01', destino: { localidadId: 'loc', parcelasDelCiclo: null } }),
    ).not.toThrow();
  });
});

describe('un contrato terminado antes de tiempo', () => {
  const terminado = contrato({ estado: 'terminado', fechaDeFin: '2027-12-31', fechaDeTerminacion: '2026-06-30' });

  it('devenga hasta el mes de su terminación y no después', () => {
    expect(() => exigirContratoDeRenta(terminado, { mes: '2026-06-01', destino })).not.toThrow();
    expect(() => exigirContratoDeRenta(terminado, { mes: '2026-08-01', destino })).toThrow(ContratoSinRentaEnEspecie);
  });
});

describe('un contrato con prórroga automática', () => {
  it('sigue rigiendo después de su fecha de fin, como en Parcelas', () => {
    const prorrogado = contrato({ fechaDeFin: '2026-04-30', prorrogaAutomatica: true });

    expect(() => exigirContratoDeRenta(prorrogado, { mes: '2027-03-01', destino })).not.toThrow();
  });

  it('la terminación anticipada manda sobre la prórroga', () => {
    const terminado = contrato({ prorrogaAutomatica: true, estado: 'terminado', fechaDeTerminacion: '2026-06-30' });

    expect(() => exigirContratoDeRenta(terminado, { mes: '2026-08-01', destino })).toThrow(ContratoSinRentaEnEspecie);
  });
});

describe('exigirMesYaEmpezado', () => {
  it('acepta meses pasados y el mes en curso, y rechaza uno futuro', () => {
    expect(() => exigirMesYaEmpezado('2026-05-17', '2026-06-01')).not.toThrow();
    expect(() => exigirMesYaEmpezado('2026-06-30', '2026-06-01')).not.toThrow();
    expect(() => exigirMesYaEmpezado('2026-07-01', '2026-06-30')).toThrow(AsignacionInvalida);
  });
});

describe('exigirDentroDeLoPactado', () => {
  it('suma lo ya devengado en otros destinos con lo nuevo y no pasa de lo pactado', () => {
    expect(() => exigirDentroDeLoPactado(contrato(), { yaDevengada: '4.0000', cantidad: '6' })).not.toThrow();
    expect(() => exigirDentroDeLoPactado(contrato(), { yaDevengada: '4.0000', cantidad: '6.0001' })).toThrow(
      RentaExcedeLoPactado,
    );
  });

  it('por cosecha no tiene tope: cada cosecha puede devengar lo pactado', () => {
    const porCosecha = contrato({ periodicidad: 'por_cosecha', cantidadPorPeriodo: '20' });
    expect(() => exigirDentroDeLoPactado(porCosecha, { yaDevengada: '20', cantidad: '20' })).not.toThrow();
  });

  it('el porcentaje no tiene tope', () => {
    const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', cantidadPorPeriodo: null });
    expect(() => exigirDentroDeLoPactado(porcentaje, { yaDevengada: '100', cantidad: '100' })).not.toThrow();
  });
});

describe('exigirParcelaDelContrato', () => {
  it('el ciclo conserva alguna parcela del contrato o se rechaza', () => {
    const delContrato = contrato({ parcelaIds: ['p1', 'p2'] });
    expect(() => exigirParcelaDelContrato(delContrato, ['p2', 'p9'])).not.toThrow();
    expect(() => exigirParcelaDelContrato(delContrato, ['p9'])).toThrow(CicloConRentaEnEspecie);
  });
});

describe('avisosDeRentaEnEspecie', () => {
  it('avisa por cada contrato sin renta devengada en el ciclo y calla cuando ya está', () => {
    const contratos = [
      { contratoId: 'a', numero: 1, producto: 'maíz' },
      { contratoId: 'b', numero: 2, producto: null },
    ];

    const avisos = avisosDeRentaEnEspecie(contratos, new Set(['b']));

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ codigo: 'renta_en_especie_sin_devengar' });
    expect(avisos[0]?.mensaje).toContain('El costo de este ciclo no incluye la renta en especie del contrato 1 (maíz)');
    expect(avisosDeRentaEnEspecie(contratos, new Set(['a', 'b']))).toEqual([]);
  });
});

describe('periodoDeRenta', () => {
  const inicio = { fechaDeInicio: '2026-03-15' };

  it.each([
    { periodicidad: 'mensual', mes: '2026-05-01', desde: '2026-05-01', hasta: '2026-05-01' },
    { periodicidad: 'bimestral', mes: '2026-04-01', desde: '2026-03-01', hasta: '2026-04-01' },
    { periodicidad: 'trimestral', mes: '2026-06-01', desde: '2026-06-01', hasta: '2026-08-01' },
    { periodicidad: 'anual', mes: '2027-02-01', desde: '2026-03-01', hasta: '2027-02-01' },
    { periodicidad: 'anual', mes: '2027-03-01', desde: '2027-03-01', hasta: '2028-02-01' },
  ])('$periodicidad: el mes $mes cae en el período $desde a $hasta', ({ periodicidad, mes, desde, hasta }) => {
    expect(periodoDeRenta({ ...inicio, periodicidad }, mes)).toEqual({ desde, hasta });
  });

  it('única o sin periodicidad es todo el contrato', () => {
    for (const periodicidad of ['unica', null])
      expect(periodoDeRenta({ ...inicio, periodicidad }, '2027-09-01')).toEqual({
        desde: '2026-03-01',
        hasta: '9999-12-01',
      });
  });
});
