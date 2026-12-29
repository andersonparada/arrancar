/** Los casos con cifras de `CIERRE-ANUAL.md` §5.3. Las cuentas se llaman como en la tabla; los montos van en quetzales. */
import { describe, expect, it } from 'vitest';
import { armarCierreDeResultados } from './partida-de-cierre.js';
import { armarTraslado, type DatosDelTraslado } from './partida-de-traslado.js';
import type { PartidaCalculada } from './partida-calculada.js';
import { situacionDeRetiros, type CuentaDeRetiros } from './retiros-del-ejercicio.js';

const q = (quetzales: number) => quetzales * 100;
/** `['Ventas', debe, haber]` en quetzales. */
const lineasDe = (partida: PartidaCalculada | null) =>
  partida?.lineas.map(({ cuentaId, debe, haber }) => [cuentaId, debe / 100, haber / 100]) ?? null;

const CODIGOS: Record<string, string> = {
  Ventas: '4.1',
  Intereses: '4.2',
  Costos: '5.1',
  Gastos: '5.2',
  Impuesto: '6.1',
  ISR: '6.1',
  'ISR de intereses': '6.2',
};
/** Cuentas de resultados con su saldo: negativo el de los ingresos. */
const saldos = (...pares: [string, number][]) =>
  pares.map(([cuentaId, saldo]) => ({ cuentaId, codigo: CODIGOS[cuentaId]!, saldo: q(saldo) }));

const cierre = (resultados: ReturnType<typeof saldos>, delEjercicio: number) =>
  armarCierreDeResultados({
    ejercicio: 2027,
    resultados,
    delEjercicioCentavos: q(delEjercicio),
    resultadoDelEjercicioId: 'Resultado',
    resultadosAcumuladosId: 'Acumulados',
  });

const delResultado = (saldo: number, cuentaId = 'Resultado', codigo = '3.1.05') => ({
  cuentaId,
  codigo,
  saldo: q(saldo),
});
const retiros = (saldo: number, cambios: Partial<CuentaDeRetiros> = {}): CuentaDeRetiros => ({
  cuentaId: 'Retiros',
  rubro: 'capital',
  naturaleza: 'deudora',
  saldo: q(saldo),
  ...cambios,
});

const traslado = (cambios: Partial<DatosDelTraslado>) =>
  armarTraslado({
    ejercicio: 2027,
    fecha: '2028-02-01',
    tipoDePersona: 'individual',
    resultadoDelEjercicio: [],
    resultadosAcumuladosId: 'Acumulados',
    capitalId: 'Capital',
    retiros: null,
    deEjerciciosAnterioresCentavos: 0,
    ...cambios,
  });

describe('A. finca individual con utilidad', () => {
  it('cierra los resultados contra «Resultado del ejercicio», en orden de código y al 31 de diciembre', () => {
    const { partida } = cierre(
      saldos(['Impuesto', 9_000], ['Ventas', -600_000], ['Gastos', 120_000], ['Costos', 330_000]),
      141_000,
    );

    expect(partida).toMatchObject({ tipo: 'cierre', fecha: '2027-12-31', glosa: 'Cierre del ejercicio 2027' });
    expect(lineasDe(partida)).toEqual([
      ['Ventas', 600_000, 0],
      ['Costos', 0, 330_000],
      ['Gastos', 0, 120_000],
      ['Impuesto', 0, 9_000],
      ['Resultado', 0, 141_000],
    ]);
  });

  it('traslada el resultado y los retiros a Capital en una línea neta', () => {
    const calculado = traslado({ resultadoDelEjercicio: [delResultado(-141_000)], retiros: retiros(80_000) });

    expect(calculado).toMatchObject({ destino: 'capital', retirosTrasladadosCentavos: q(80_000) });
    expect(calculado.partida).toMatchObject({
      tipo: 'traslado',
      fecha: '2028-02-01',
      glosa: 'Traslado del resultado del ejercicio 2027',
    });
    expect(lineasDe(calculado.partida)).toEqual([
      ['Resultado', 141_000, 0],
      ['Retiros', 0, 80_000],
      ['Capital', 0, 61_000],
    ]);
  });
});

describe('A2. la misma con pérdida', () => {
  it('cierra con la pérdida al Debe y la baja del Capital junto con los retiros', () => {
    const { partida } = cierre(
      saldos(['Ventas', -400_000], ['Costos', 330_000], ['Gastos', 120_000], ['Impuesto', 6_000]),
      -56_000,
    );

    expect(lineasDe(partida)?.at(-1)).toEqual(['Resultado', 56_000, 0]);
    const { partida: trasladada } = traslado({
      resultadoDelEjercicio: [delResultado(56_000)],
      retiros: retiros(80_000),
    });
    expect(lineasDe(trasladada)).toEqual([
      ['Resultado', 0, 56_000],
      ['Retiros', 0, 80_000],
      ['Capital', 136_000, 0],
    ]);
  });
});

describe('B. sociedad sobre utilidades', () => {
  it('cierra y traslada a Resultados acumulados, sin tocar retiros', () => {
    const { partida } = cierre(
      saldos(
        ['Ventas', -2_000_000],
        ['Intereses', -10_000],
        ['Costos', 1_200_000],
        ['Gastos', 500_000],
        ['ISR', 80_000],
        ['ISR de intereses', 1_000],
      ),
      229_000,
    );

    expect(lineasDe(partida)?.at(-1)).toEqual(['Resultado', 0, 229_000]);
    const calculado = traslado({
      tipoDePersona: 'juridica',
      resultadoDelEjercicio: [delResultado(-229_000)],
      retiros: retiros(5_000),
    });
    expect(calculado.destino).toBe('resultados_acumulados');
    expect(lineasDe(calculado.partida)).toEqual([
      ['Resultado', 229_000, 0],
      ['Acumulados', 0, 229_000],
    ]);
  });
});

describe('C. apertura del 1 de enero con cuentas del año anterior', () => {
  const calculado = () => cierre(saldos(['Ventas', -350_000], ['Gastos', 245_000]), 90_000);

  it('lleva lo del año al resultado y lo anterior a acumulados', () => {
    expect(calculado().deEjerciciosAnterioresCentavos).toBe(q(15_000));
    expect(lineasDe(calculado().partida)).toEqual([
      ['Ventas', 350_000, 0],
      ['Gastos', 0, 245_000],
      ['Resultado', 0, 90_000],
      ['Acumulados', 0, 15_000],
    ]);
  });

  it('en la individual, las dos cifras pasan a Capital', () => {
    const { partida } = traslado({
      resultadoDelEjercicio: [delResultado(-90_000)],
      deEjerciciosAnterioresCentavos: q(15_000),
    });

    expect(lineasDe(partida)).toEqual([
      ['Resultado', 90_000, 0],
      ['Acumulados', 15_000, 0],
      ['Capital', 0, 105_000],
    ]);
  });

  it('en la sociedad, lo anterior ya está donde va', () => {
    const { partida } = traslado({
      tipoDePersona: 'juridica',
      resultadoDelEjercicio: [delResultado(-90_000)],
      deEjerciciosAnterioresCentavos: q(15_000),
    });

    expect(lineasDe(partida)).toEqual([
      ['Resultado', 90_000, 0],
      ['Acumulados', 0, 90_000],
    ]);
  });
});

describe('D. año sin ingresos ni gastos', () => {
  it('no tiene partida de cierre, y los retiros sí pasan a Capital', () => {
    expect(cierre([], 0)).toEqual({ deEjerciciosAnterioresCentavos: 0, partida: null });
    expect(lineasDe(traslado({ retiros: retiros(5_000) }).partida)).toEqual([
      ['Retiros', 0, 5_000],
      ['Capital', 5_000, 0],
    ]);
  });

  it('sin nada que trasladar no hay partida', () => {
    expect(traslado({ resultadoDelEjercicio: [delResultado(0)], retiros: retiros(0) }).partida).toBeNull();
  });
});

describe('E. año cerrado tarde', () => {
  it('traslada solo lo que no llevó el traslado del año anterior, hecho después del 31 de diciembre', () => {
    // Al 31-dic-2028: resultado −241,000 y retiros 100,000; el traslado de 2027, hecho en 2029, los rebaja.
    const { partida } = traslado({
      ejercicio: 2028,
      resultadoDelEjercicio: [delResultado(-241_000 + 141_000)],
      retiros: retiros(100_000 - 80_000),
    });

    expect(lineasDe(partida)).toEqual([
      ['Resultado', 100_000, 0],
      ['Retiros', 0, 20_000],
      ['Capital', 0, 80_000],
    ]);
  });
});

describe('a dónde va y qué se salda', () => {
  const resultadoDelEjercicio = [delResultado(-30, 'Otro resultado', '3.1.09'), delResultado(-100)];

  it('salda todas las cuentas del rubro «Resultado del ejercicio», en orden de código', () => {
    expect(lineasDe(traslado({ tipoDePersona: null, resultadoDelEjercicio }).partida)).toEqual([
      ['Resultado', 100, 0],
      ['Otro resultado', 30, 0],
      ['Acumulados', 0, 130],
    ]);
  });

  it('sin el capital enlazado, o sin datos fiscales, va a acumulados', () => {
    const datos = { resultadoDelEjercicio, retiros: retiros(50) };

    for (const cambio of [{ capitalId: null }, { tipoDePersona: null }]) {
      expect(traslado({ ...datos, ...cambio })).toMatchObject({
        destino: 'resultados_acumulados',
        retirosTrasladadosCentavos: 0,
      });
    }
  });

  it.each([
    ['sin_cuenta', null],
    ['misma_que_capital', retiros(50, { cuentaId: 'Capital' })],
    ['no_es_deudora_de_patrimonio', retiros(50, { rubro: 'cuentas_por_cobrar_partes_relacionadas' })],
    ['no_es_deudora_de_patrimonio', retiros(50, { naturaleza: 'acreedora' })],
    ['saldo_acreedor', retiros(-50)],
    ['sin_saldo', retiros(0)],
    ['se_traslada', retiros(50, { rubro: 'aportes_para_futuras_capitalizaciones' })],
  ])('los retiros quedan en «%s»', (situacion, cuenta) => {
    expect(situacionDeRetiros(cuenta, 'Capital')).toBe(situacion);
    expect(traslado({ retiros: cuenta }).retirosTrasladadosCentavos).toBe(situacion === 'se_traslada' ? q(50) : 0);
  });
});
