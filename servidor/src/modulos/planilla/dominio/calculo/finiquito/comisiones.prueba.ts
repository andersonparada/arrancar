import { describe, expect, it } from 'vitest';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { diarioDelGoce } from '../../vacaciones/diario-del-goce.js';
import { sumarDias } from '../../periodos-de-planilla.js';
import { aEntero } from '../fraccion.js';
import { A, B, finiquito, meses } from './comisiones.soporte.js';
import { calcularFiniquito } from './finiquito.js';
import type { EntradaDeFiniquito } from './tipos.js';

const SALDO = {
  aguinaldoPagadoDelPeriodo: 0,
  bono14PagadoDelPeriodo: 0,
  aguinaldoPendientePeriodoAnterior: 0,
  bono14PendientePeriodoAnterior: 0,
  ordinarioDesdeDic: 0,
  ordinarioDesdeJul: 0,
  promedioDiarioDeVacaciones: 22_667,
};

const montos = (entrada: EntradaDeFiniquito) =>
  Object.fromEntries(
    calcularFiniquito(entrada).computos.map((c) => [`${c.prestacion} ${c.periodoDePrestacion ?? ''}`.trim(), c.monto]),
  );
const codigos = (entrada: EntradaDeFiniquito) => calcularFiniquito(entrada).avisos.map(({ codigo }) => codigo);
const goce = (entrada: EntradaDeFiniquito) =>
  diarioDelGoce({
    entrada,
    fechas: Array.from({ length: 17 }, (_, i) => ({ fecha: sumarDias('2026-08-03', i), piso: null })),
    conElMayor: false,
  });
/** El goce del 3 de agosto de 2026: la ventana cierra el 30 de junio. */
const alAniversario = (persona: typeof A, mesesDelPromedioDeVacaciones: number) => {
  const base = finiquito(persona, { fechaDeFin: '2026-06-30' });
  return { ...base, configuracion: { ...base.configuracion, mesesDelPromedioDeVacaciones } };
};

describe('DET-5B: el promedio de las vacaciones gozadas lleva las comisiones', () => {
  // La ventana de 3 meses que cierra el 30 de junio toma además el 31 de marzo: por eso no es Q3,456.67 ni Q3,173.33.
  it.each([
    ['A, sueldo y comisión, 12 meses', { persona: A, cuantos: 12, total: 385_333 }],
    ['B, solo comisión, 12 meses', { persona: B, cuantos: 12, total: 357_000 }],
    ['A en empresa agrícola, 3 meses', { persona: A, cuantos: 3, total: 349_384 }],
    ['B en empresa agrícola, 3 meses', { persona: B, cuantos: 3, total: 320_746 }],
  ])('%s', (_, { persona, cuantos, total }) => {
    expect(goce(alAniversario(persona, cuantos)).total).toBe(total);
  });

  it('a quien tiene sueldo le falta el complemento si solo se le paga su sueldo', () => {
    expect(goce(alAniversario(A, 12)).complementoDeComision).toBe(true);
    const sinComision = { ...alAniversario(A, 12), historial: meses(A, false) };
    expect(goce(sinComision).complementoDeComision).toBe(false);
  });
});

describe('DET-5B: el finiquito de quien gana comisión', () => {
  it('A: aguinaldo de diciembre, Bono 14 y vacaciones con cada año en la ventana de su aniversario', () => {
    const calculado = montos({ ...finiquito(A), pagos: finiquito(A).pagos });

    expect(calculado['bono_14 2026-07-01']).toBe(340_000);
    expect(calculado['aguinaldo 2026-12-01']).toBe(56_667);
    expect(calculado['vacaciones']).toBe(502_575);
  });

  it('B: lo mismo con solo comisión', () => {
    const calculado = montos(finiquito(B));

    expect(calculado['bono_14 2026-07-01']).toBe(315_000);
    expect(calculado['aguinaldo 2026-12-01']).toBe(52_500);
    expect(calculado['vacaciones']).toBe(464_973);
  });

  it('la cuenta año por año queda en la foto del cómputo', () => {
    const vacaciones = calcularFiniquito(finiquito(A)).computos.find((c) => c.prestacion === 'vacaciones')!;

    expect(vacaciones.parametros['cuentaPorAnio']).toBe(
      `15.00 días × Q ${deCentavos(22_667)} (año cumplido el 2026-07-01) + 7.56 días × Q 215.00 (hasta la fecha de fin)`,
    );
    expect(vacaciones.parametros['diasPagados']).toBe('22.56');
  });

  it('a quien no gana comisión no le cambia ninguna cifra: todo con la ventana de la fecha de fin', () => {
    const sinComision = finiquito(A, { historial: meses(A, false) });
    const vacaciones = calcularFiniquito(sinComision).computos.find((c) => c.prestacion === 'vacaciones')!;

    expect(vacaciones.monto).toBe(485_075);
    expect(vacaciones.parametros).not.toHaveProperty('cuentaPorAnio');
    expect(codigos(sinComision).filter((codigo) => codigo.startsWith('comision'))).toEqual([]);
  });

  it('la comisión anotada en el finiquito entra en los tres promedios, con su día de descanso', () => {
    const anotada = { desde: '2026-12-31', hasta: '2026-12-31', baseOrdinaria: 140_000, baseVacaciones: 140_000 };
    const antes = montos(finiquito(A));
    const despues = montos(finiquito(A, { delFiniquito: [{ ...anotada, comision: 140_000 }] }));

    expect(despues['aguinaldo 2026-12-01']! - antes['aguinaldo 2026-12-01']!).toBe(11_666);
    expect(despues['bono_14 2026-07-01']! - antes['bono_14 2026-07-01']!).toBe(11_667);
    // Solo los 7.56 días del año en curso: el año cumplido el 1 de julio se promedia con su propia ventana.
    expect(despues['vacaciones']! - antes['vacaciones']!).toBe(2_941);
  });

  it('un año pendiente sin historia va con el promedio de la fecha de fin, y se avisa', () => {
    const saldoInicial = { ...SALDO, fechaDeCorte: '2026-07-31', diasDeVacacionesPendientes: '15.00' };
    const conSaldo = finiquito(A, { historial: meses(A).slice(13), saldoInicial });

    expect(codigos(conSaldo)).toContain('vacaciones_sin_historia_de_su_anio');
    expect(codigos(conSaldo)).toContain('comision_saldo_inicial');
  });
});

describe('DET-5B: cuando falta historia de las comisiones', () => {
  /** Solo comisión con 4 meses de recibos de Q6,300. */
  const cuatroMeses = (conComision: boolean) =>
    finiquito(B, {
      fechaDeFin: '2026-12-31',
      antiguedadDesde: '2024-01-01',
      historial: meses(B, conComision).slice(14),
    });
  const delGoce = (entrada: EntradaDeFiniquito) => diarioDelGoce({ entrada, fechas: [], conElMayor: false });

  it('no se divide entre meses sin datos: Q6,300 al mes son Q210 por día', () => {
    const calculado = goce(cuatroMeses(true));

    expect(aEntero(calculado.tramos[0]!.diario)).toBe(21_000);
    expect(calculado.avisosDeComision).toContainEqual({ codigo: 'comision_historia_parcial', detalle: '4 de 12' });
  });

  it('sin comisiones se sigue dividiendo como antes', () => {
    const calculado = goce({ ...cuatroMeses(false), soloComision: false });

    expect(aEntero(calculado.tramos[0]!.diario)).toBe(7_000);
    expect(calculado.avisosDeComision).toEqual([]);
  });

  it('solo comisión sin ningún recibo se dice aparte; con saldo inicial se pregunta si las incluye', () => {
    expect(delGoce(finiquito(B, { historial: [] })).avisosDeComision).toEqual([
      { codigo: 'comision_sin_historia', detalle: null },
    ]);
  });

  /** La comisión anotada en el finiquito, con su sexta parte. */
  const anotada = { desde: '2026-12-31', hasta: '2026-12-31', baseOrdinaria: 700_000, baseVacaciones: 700_000 };
  const soloAnotada = { historial: [], delFiniquito: [{ ...anotada, comision: 700_000 }] };

  it.each([
    ['solo comisión', B, 'comision_sin_historia'],
    ['sueldo y comisión', A, 'comision_sin_historia_con_sueldo'],
  ])('sin ningún recibo, una comisión anotada en el finiquito no es historia: %s', (_, persona, codigo) => {
    const avisos = codigos(finiquito(persona, soloAnotada)).filter((c) => c.startsWith('comision_'));

    expect(avisos).toEqual([codigo]);
  });

  it('a quien ingresó en el mes en que sale, lo anotado es toda su historia', () => {
    const nuevo = finiquito(B, { ...soloAnotada, antiguedadDesde: '2026-12-01' });

    expect(codigos(nuevo).filter((codigo) => codigo.startsWith('comision_'))).toEqual([]);
  });

  it('un mes con pagos y sin comisión se avisa', () => {
    const historial = meses(A).map((recibo) => (recibo.desde === '2026-12-01' ? { ...recibo, comision: 0 } : recibo));

    expect(delGoce(finiquito(A, { historial })).avisosDeComision).toContainEqual({
      codigo: 'comision_meses_sin_comision',
      detalle: 'diciembre de 2026',
    });
  });
});
