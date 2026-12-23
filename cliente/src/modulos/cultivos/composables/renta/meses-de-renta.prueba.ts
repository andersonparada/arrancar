import { describe, expect, it } from 'vitest';
import type { ContratoParaRenta } from '../../servicios/contratos-en-especie.api';
import {
  cantidadDelMes,
  dependeDeLaCosecha,
  esEnEspecie,
  mesesDelContrato,
  mesesPendientes,
  nombreDelMes,
  primerDiaDelMes,
  sumarMeses,
} from './meses-de-renta';

const contrato = (cambios: Partial<ContratoParaRenta> = {}): ContratoParaRenta => ({
  id: 'c1',
  numero: 1,
  anioDeNumero: 2026,
  localidadId: 'l1',
  localidadNombre: 'Finca',
  contraparte: 'Dueño',
  clase: 'arrendamiento',
  estado: 'vigente',
  fechaDeInicio: '2026-01-15',
  fechaDeFin: null,
  prorrogaAutomatica: false,
  fechaDeTerminacion: null,
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  cantidadPorPeriodo: '10',
  unidadDeEspecie: 'quintal',
  porcentajeDeCosecha: null,
  producto: 'Maíz',
  articuloId: null,
  parcelas: [],
  ...cambios,
});

const renta = (mes: string, estado: 'vigente' | 'anulada' = 'vigente', contratoId = 'c1') => ({
  contratoId,
  mes,
  estado,
});

describe('fechas de la renta', () => {
  it('suma meses cruzando el año', () => {
    expect(sumarMeses('2026-11-01', 3)).toBe('2027-02-01');
    expect(sumarMeses('2026-01-01', 12)).toBe('2027-01-01');
  });

  it('da el primer día y el nombre del mes', () => {
    expect(primerDiaDelMes('2026-03-18')).toBe('2026-03-01');
    expect(nombreDelMes('2026-03-01')).toBe('Marzo de 2026');
  });
});

describe('meses del contrato', () => {
  it('va del inicio al mes en curso, el más reciente primero', () => {
    expect(mesesDelContrato(contrato(), '2026-03-20')).toEqual(['2026-03-01', '2026-02-01', '2026-01-01']);
  });

  it('se detiene en la terminación o el fin, lo que ocurra antes', () => {
    const terminado = contrato({ fechaDeFin: '2026-12-31', fechaDeTerminacion: '2026-02-10' });
    expect(mesesDelContrato(terminado, '2026-06-01')).toEqual(['2026-02-01', '2026-01-01']);
  });
});

describe('meses pendientes', () => {
  it('propone los meses sin renta vigente, del más antiguo al más reciente', () => {
    const hechas = [renta('2026-02-01'), renta('2026-03-01', 'anulada')];
    expect(mesesPendientes(contrato(), hechas, '2026-03-20')).toEqual(['2026-01-01', '2026-03-01']);
  });

  it('no cuenta las rentas de otro contrato', () => {
    expect(mesesPendientes(contrato(), [renta('2026-01-01', 'vigente', 'otro')], '2026-01-20')).toEqual(['2026-01-01']);
  });

  it('en un contrato trimestral propone cada mes sin renta, no solo el primero del período', () => {
    const trimestral = contrato({ periodicidad: 'trimestral', fechaDeInicio: '2026-01-01' });
    expect(mesesPendientes(trimestral, [renta('2026-02-01')], '2026-04-10')).toEqual([
      '2026-01-01',
      '2026-03-01',
      '2026-04-01',
    ]);
  });

  it('en un contrato anual propone los doce meses', () => {
    const anual = contrato({ periodicidad: 'anual', fechaDeInicio: '2026-01-01' });
    expect(mesesPendientes(anual, [], '2026-12-05')).toHaveLength(12);
  });

  it('propone los meses sin devengar de un contrato terminado', () => {
    const terminado = contrato({ estado: 'terminado', fechaDeTerminacion: '2026-03-10' });
    expect(mesesPendientes(terminado, [renta('2026-01-01')], '2026-09-01')).toEqual(['2026-02-01', '2026-03-01']);
  });

  it('no propone nada si la periodicidad no es por meses', () => {
    expect(mesesPendientes(contrato({ periodicidad: 'por_cosecha' }), [], '2026-08-01')).toEqual([]);
    expect(mesesPendientes(contrato({ periodicidad: null }), [], '2026-08-01')).toEqual([]);
  });
});

describe('forma de renta', () => {
  it('reconoce la renta en especie', () => {
    expect(esEnEspecie(contrato())).toBe(true);
    expect(esEnEspecie(contrato({ formaDeRenta: 'especie_porcentaje' }))).toBe(true);
    expect(esEnEspecie(contrato({ formaDeRenta: 'dinero' }))).toBe(false);
    expect(esEnEspecie(contrato({ formaDeRenta: null }))).toBe(false);
  });

  it('no ofrece la aparcería, cuya parte del dueño no se devenga como costo', () => {
    expect(esEnEspecie(contrato({ clase: 'aparceria', formaDeRenta: 'especie_porcentaje' }))).toBe(false);
  });
});

describe('cantidad del mes', () => {
  it('reparte la cantidad del período entre sus meses y el último absorbe el redondeo', () => {
    const anual = contrato({ periodicidad: 'anual', fechaDeInicio: '2026-01-01', cantidadPorPeriodo: '100' });
    expect(cantidadDelMes(anual, '2026-01-01')).toBe('8.3333');
    expect(cantidadDelMes(anual, '2026-11-01')).toBe('8.3333');
    expect(cantidadDelMes(anual, '2026-12-01')).toBe('8.3337');
  });

  it('en un contrato mensual es la cantidad completa', () => {
    expect(cantidadDelMes(contrato({ cantidadPorPeriodo: '10' }), '2026-05-01')).toBe('10');
  });

  it('suma la cantidad del período en cada ciclo, también el segundo', () => {
    const trimestral = contrato({ periodicidad: 'trimestral', fechaDeInicio: '2026-01-01', cantidadPorPeriodo: '30' });
    expect(cantidadDelMes(trimestral, '2026-04-01')).toBe('10');
    expect(cantidadDelMes(trimestral, '2026-06-01')).toBe('10');
  });

  it('es nula si la periodicidad no es por meses', () => {
    expect(cantidadDelMes(contrato({ periodicidad: 'por_cosecha' }), '2026-05-01')).toBeNull();
  });
});

describe('un contrato con prórroga automática', () => {
  it('sigue ofreciendo meses después de su fecha de fin', () => {
    const prorrogado = contrato({ fechaDeInicio: '2025-01-01', fechaDeFin: '2025-12-31', prorrogaAutomatica: true });

    expect(mesesDelContrato(prorrogado, '2026-03-10')[0]).toBe('2026-03-01');
    expect(mesesDelContrato({ ...prorrogado, prorrogaAutomatica: false }, '2026-03-10')[0]).toBe('2025-12-01');
  });

  it('la terminación anticipada manda sobre la prórroga', () => {
    const terminado = contrato({ prorrogaAutomatica: true, fechaDeTerminacion: '2026-02-10' });

    expect(mesesDelContrato(terminado, '2026-06-01')[0]).toBe('2026-02-01');
  });
});

describe('lo que depende de la cosecha no se propone por meses', () => {
  it('ni «por cosecha» ni el porcentaje tienen meses pendientes ni cantidad del mes', () => {
    const porCosecha = contrato({ periodicidad: 'por_cosecha' });
    const porcentaje = contrato({ formaDeRenta: 'especie_porcentaje', periodicidad: 'mensual' });

    expect(mesesPendientes(porCosecha, [], '2026-06-01')).toEqual([]);
    expect(mesesPendientes(porcentaje, [], '2026-06-01')).toEqual([]);
    expect(cantidadDelMes(porcentaje, '2026-03-01')).toBeNull();
    expect(dependeDeLaCosecha(porCosecha)).toBe(true);
    expect(dependeDeLaCosecha(contrato())).toBe(false);
  });
});
