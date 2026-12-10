import { describe, expect, it } from 'vitest';
import { avisosDeRentaEnEspecie } from './aviso-de-renta-en-especie.js';
import { AsignacionInvalida } from './errores-de-asignaciones.js';
import { ContratoSinRentaEnEspecie, RentaFueraDelContrato } from './errores-de-renta-en-especie.js';
import { exigirRentaValida, montoDeRentaEnCentavos, primerDiaDelMes } from './renta-en-especie.js';
import { exigirContratoDeRenta } from './reglas-de-renta-en-especie.js';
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
  const renta = { contratoId: 'c', mes: '2026-05-01', cantidad: '10', articuloId: 'a', valorUnitario: '250' };

  it('el mes es el día uno de un mes real', () => {
    expect(primerDiaDelMes('2026-05-17')).toBe('2026-05-01');
    expect(() => exigirRentaValida(renta)).not.toThrow();
    expect(() => exigirRentaValida({ ...renta, mes: '2026-05-02' })).toThrow(AsignacionInvalida);
    expect(() => exigirRentaValida({ ...renta, mes: '2026-13-01' })).toThrow(AsignacionInvalida);
  });
});

const contrato = (cambios: Partial<ContratoDeRenta> = {}): ContratoDeRenta => ({
  contratoId: 'c1',
  numero: 3,
  localidadId: 'loc',
  lado: 'recibido',
  clase: 'arrendamiento',
  estado: 'vigente',
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'mensual',
  producto: 'maíz',
  unidadDeEspecie: 'quintal',
  cantidadPorPeriodo: '10',
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  parcelaIds: ['p1'],
  ...cambios,
});

const destino = { localidadId: 'loc', parcelasDelCiclo: ['p1', 'p2'] };

describe('exigirContratoDeRenta', () => {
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
    ['anulado', { estado: 'anulado' }],
    ['que empieza después', { fechaDeInicio: '2026-06-01' }],
    ['que terminó antes', { fechaDeFin: '2026-04-30' }],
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
