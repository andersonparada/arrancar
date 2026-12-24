/** Las pruebas de la respuesta del 2026-12-23 a CU-7h: la renta en porcentaje y la parcela anotada en la cosecha. */
import { describe, expect, it } from 'vitest';
import type { BaseDeLaCosecha } from './base-de-la-cosecha.js';
import { cosechadoDelContrato, type CosechaDelDia, type ParcelaDeLaCosecha } from './cosechas-por-contrato.js';
import { avisosDeLaCuenta } from './cuenta-de-la-renta.js';
import { parcelaDeLaCosecha } from './parcela-de-la-cosecha.js';
import { excesoPorLaAnulacion } from './reglas-de-renta-al-cerrar.js';
import { porcentajeDe, aTexto } from './reglas-de-renta-por-cosecha.js';
import { contrato } from './reglas-de-renta.soporte.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

const parcela = (parcelaId: string, areaSembradaCentesimas: number) => ({ parcelaId, areaSembradaCentesimas });
const cosecha = (parcelaId: string | null, cantidad: string, fecha = '2026-09-15'): CosechaDelDia => ({
  fecha,
  parcelaId,
  cantidad: `${cantidad}.0000`,
});
const uno = contrato({ contratoId: 'uno', numero: 1, parcelaIds: ['a'] });
const dos = contrato({ contratoId: 'dos', numero: 2, parcelaIds: ['b'] });

/** A = 2 mz, B = 1 mz y C = 1 mz propia. */
const parcelas = [parcela('a', 2), parcela('b', 1), parcela('c', 1)];
const cosechas = [cosecha('a', '60'), cosecha('b', '30'), cosecha(null, '40')];

function calcular(
  elContrato: typeof uno,
  cambios: {
    cosechas?: CosechaDelDia[];
    parcelas?: ParcelaDeLaCosecha[];
    base?: BaseDeLaCosecha;
  } = {},
) {
  const entrada = { cosechas, parcelas, base: 'parcela_anotada' as const, ...cambios };
  return cosechadoDelContrato(elContrato, entrada);
}

const tope = (porcentaje: string, total: string | null) =>
  aTexto(porcentajeDe(porcentaje, cantidadEnDiezmilesimas(total ?? '0')));

describe('la base de la renta en porcentaje', () => {
  it('con la parcela anotada: 80 y 40, rentas 16 y 10', () => {
    expect(calcular(uno)).toMatchObject({ total: '80.0000', anotado: '60.0000', repartido: '20.0000' });
    expect(calcular(dos)).toMatchObject({ total: '40.0000', anotado: '30.0000', repartido: '10.0000' });
    expect(tope('20', calcular(uno).total)).toBe('16.0000');
    expect(tope('25', calcular(dos).total)).toBe('10.0000');
  });

  it('con todo por área: 65 y 32.5, rentas 13 y 8.125', () => {
    const porArea = { base: 'area_sembrada' as const };

    expect(calcular(uno, porArea)).toMatchObject({ total: '65.0000', anotado: '0.0000' });
    expect(calcular(dos, porArea)).toMatchObject({ total: '32.5000' });
    expect(tope('20', '65.0000')).toBe('13.0000');
    expect(tope('25', '32.5000')).toBe('8.1250');
  });

  it('A de un contrato y B propia: la base de A es 45', () => {
    const entrada = {
      parcelas: [parcela('a', 1), parcela('b', 1)],
      cosechas: [cosecha('a', '40'), cosecha('b', '70'), cosecha(null, '10')],
    };

    expect(calcular(uno, entrada).total).toBe('45.0000');
    expect(tope('10', '45.0000')).toBe('4.5000');
  });

  it('todo anotado en tierra propia no genera renta ni estimado', () => {
    expect(calcular(uno, { cosechas: [cosecha('c', '100')] })).toMatchObject({
      total: '0.0000',
      anotado: '0.0000',
      repartido: '0.0000',
      fuera: [],
    });
  });

  it('un contrato de todas las parcelas tiene la base igual al total con las dos opciones', () => {
    const todo = contrato({ parcelaIds: ['a', 'b', 'c'] });

    expect(calcular(todo).total).toBe('130.0000');
    expect(calcular(todo, { base: 'area_sembrada' }).total).toBe('130.0000');
  });

  it('en un ciclo de una sola parcela toda la cosecha es de ella, sin estimar', () => {
    const sola = { parcelas: [parcela('a', 3)], cosechas: [cosecha(null, '100')] };

    expect(calcular(uno, sola)).toMatchObject({ total: '100.0000', anotado: '100.0000', repartido: '0.0000' });
  });

  it('anotada en una parcela con su contrato vencido, solo esa recibe la base y se avisa', () => {
    const vencido = contrato({ contratoId: 'dos', numero: 2, parcelaIds: ['b'], fechaDeFin: '2026-08-31' });
    const entrada = { cosechas: [cosecha('b', '30')] };

    expect(calcular(uno, entrada).total).toBe('0.0000');
    expect(calcular(vencido, entrada)).toMatchObject({
      total: '30.0000',
      fuera: [{ fecha: '2026-09-15', parcelaId: 'b', numero: 2 }],
    });
  });

  it('se trunca una sola vez: tres cortes de 100 con un tercio del área dan 100', () => {
    const tercios = [parcela('a', 1), parcela('b', 2)];
    const tres = ['2026-07-01', '2026-08-01', '2026-09-01'].map((fecha) => cosecha(null, '100', fecha));

    expect(calcular(uno, { parcelas: tercios, cosechas: tres }).total).toBe('100.0000');
  });

  it('tres parcelas iguales de un contrato: 100 quintales son 100 de base', () => {
    const todo = contrato({ parcelaIds: ['a', 'b', 'c'] });
    const iguales = [parcela('a', 1), parcela('b', 1), parcela('c', 1)];

    const resultado = calcular(todo, { parcelas: iguales, cosechas: [cosecha(null, '100')] });

    expect(tope('10', resultado.total)).toBe('10.0000');
  });

  it('un corte nuevo anotado en A no baja la base de B', () => {
    const antes = calcular(dos).total;

    expect(calcular(dos, { cosechas: [...cosechas, cosecha('a', '50')] }).total).toBe(antes);
  });

  it('límite conocido: con área sembrada, agregar otra parcela baja la base de lo ya cosechado', () => {
    const sola = { parcelas: [parcela('a', 1)], cosechas: [cosecha('a', '100')], base: 'area_sembrada' as const };
    const conOtra = { ...sola, parcelas: [parcela('a', 1), parcela('x', 1)] };

    expect(tope('25', calcular(uno, sola).total)).toBe('25.0000');
    expect(tope('25', calcular(uno, conOtra).total)).toBe('12.5000');
    expect(calcular(uno, { ...conOtra, base: 'parcela_anotada' }).total).toBe('100.0000');
  });

  it('sin cosechas del artículo la base es nula', () => {
    expect(calcular(uno, { cosechas: [] }).total).toBeNull();
  });
});

describe('la cuenta de cada contrato', () => {
  const cuenta = {
    arrendante: 'Julio Pérez',
    producto: 'Maíz',
    numero: 1,
    porcentaje: '20.00',
    base: 'parcela_anotada' as const,
    anotado: '60.0000',
    repartido: '20.0000',
    diasMixtos: { cosechado: '130.0000', sinParcela: '40.0000', anotado: '60.0000', repartido: '20.0000' },
    unidad: 'qq',
  };

  it('explica lo anotado, lo repartido y el tope, y avisa lo estimado', () => {
    expect(avisosDeLaCuenta(cuenta)).toEqual([
      {
        codigo: 'cuenta_de_la_renta',
        mensaje:
          'Julio Pérez, contrato 1, Maíz: anotado en sus parcelas 60 + repartido por área 20 = 80; el 20 % es 16.',
      },
      {
        codigo: 'cosecha_repartida_por_area',
        mensaje:
          'De 130 qq, 40 no dicen de qué parcela salieron y se repartieron por área. Al contrato 1 le tocan 60 anotados y 20 estimados.',
      },
    ]);
  });

  it('con todo por área dice que la empresa lo eligió', () => {
    const porArea = { cosechado: '130.0000', sinParcela: '40.0000', anotado: '0.0000', repartido: '65.0000' };
    const [, aviso] = avisosDeLaCuenta({
      ...{ ...cuenta, base: 'area_sembrada', anotado: '0.0000', repartido: '65.0000' },
      diasMixtos: porArea,
    });

    expect(aviso?.mensaje).toBe('La empresa eligió repartir todo por área: de 130 qq, al contrato 1 le tocan 65.');
  });

  it('sin nada que cuente para el contrato dice que no hay cosecha en sus parcelas', () => {
    expect(avisosDeLaCuenta({ ...cuenta, anotado: '0.0000', repartido: '0.0000' })).toEqual([
      { codigo: 'cuenta_de_la_renta', mensaje: 'Julio Pérez, contrato 1: no hay cosecha en sus parcelas.' },
    ]);
  });

  it('no avisa lo estimado si nada se repartió en los días en que mandaba solo en parte', () => {
    const sinReparto = { ...cuenta.diasMixtos, repartido: '0.0000' };

    expect(avisosDeLaCuenta({ ...cuenta, diasMixtos: sinReparto })).toHaveLength(1);
  });
});

describe('la parcela de la cosecha', () => {
  const dosParcelas = { parcelasDelCiclo: ['a', 'b'], parcelaId: null };

  it('opcional y no_pedir aceptan la cosecha sin parcela', () => {
    expect(parcelaDeLaCosecha({ ...dosParcelas, pedir: 'opcional' })).toBeNull();
    expect(parcelaDeLaCosecha({ ...dosParcelas, pedir: 'no_pedir' })).toBeNull();
  });

  it('obligatoria la rechaza en un ciclo de varias', () => {
    expect(() => parcelaDeLaCosecha({ ...dosParcelas, pedir: 'obligatoria' })).toThrow('Diga de qué parcela');
  });

  it('la única parcela del ciclo se anota con las tres opciones', () => {
    for (const pedir of ['opcional', 'obligatoria', 'no_pedir'] as const)
      expect(parcelaDeLaCosecha({ pedir, parcelaId: null, parcelasDelCiclo: ['a'] })).toBe('a');
  });

  it('con no_pedir, la que llegue se valida y se guarda', () => {
    expect(parcelaDeLaCosecha({ ...dosParcelas, parcelaId: 'b', pedir: 'no_pedir' })).toBe('b');
  });

  it('una parcela ajena al ciclo no se acepta', () => {
    expect(() => parcelaDeLaCosecha({ ...dosParcelas, parcelaId: 'z', pedir: 'opcional' })).toThrow('no es de este');
  });
});

describe('el exceso que causa anular una cosecha', () => {
  const excedido = (contratoId: string, elTope: string) => ({
    ...{ contratoId, porcentaje: '10.00', devengado: '5.0000', tope: elTope },
  });
  const antes = [{ cuenta: { contratoId: 'uno', tope: '8.0000' } }, { cuenta: { contratoId: 'dos', tope: '2.0000' } }];

  it('solo cuentan los contratos cuyo tope baja', () => {
    expect(excesoPorLaAnulacion(antes, [excedido('dos', '2.0000')])).toBeUndefined();
    expect(excesoPorLaAnulacion(antes, [excedido('dos', '2.0000'), excedido('uno', '4.0000')])?.contratoId).toBe('uno');
  });
});
