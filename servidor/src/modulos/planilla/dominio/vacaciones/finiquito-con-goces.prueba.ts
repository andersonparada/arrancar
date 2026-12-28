/** GOCE-1a: el finiquito con goces registrados (pruebas 8, 9, 10, 11 y 14 del plan, con las cifras del contador). */
import { describe, expect, it } from 'vitest';
import { avisosDelMinimo } from '../calculo/finiquito/avisos-de-vacaciones.js';
import { calcularFiniquito } from '../calculo/finiquito/finiquito.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito, GoceDeVacaciones } from '../calculo/finiquito/tipos.js';
import { fraccion } from '../calculo/fraccion.js';
import { sumarDias } from '../periodos-de-planilla.js';
import { conSemanas, entradaDeGoce, suspendidoUnDia } from './goces.soporte.js';

const vacaciones = (entrada: EntradaDeFiniquito): ComputoDeFiniquito => calcularFiniquito(entrada).computos[0]!;

/** Trece semanas hasta el 11 de julio de 2027 (91 días); dos de ellas gozadas del 3 al 16 de mayo. */
const GOCE_DE_MAYO: GoceDeVacaciones = {
  desde: '2027-05-03',
  hasta: '2027-05-16',
  dias: '12.00',
  saleDeLaVentana: true,
};
const jornalConGoce = (cambios: Partial<EntradaDeFiniquito> = {}) =>
  entradaDeGoce({ historial: conSemanas(89_600, ['2027-05-03', '2027-05-10']), goces: [GOCE_DE_MAYO], ...cambios });

const ASUETOS = ['2026-09-15', '2026-10-20'];
/** Los 78 días de lunes a sábado del 12 de septiembre al 11 de diciembre de 2026. */
const fechasHabiles = (): string[] =>
  Array.from({ length: 91 }, (_, i) => sumarDias('2026-09-12', i)).filter((f) => new Date(f).getUTCDay() !== 0);

describe('el promedio del finiquito con goces (G)', () => {
  it('9,856 × 91 ÷ 77 ÷ 90 = Q129.42 y no Q109.51', () => {
    const computo = vacaciones(jornalConGoce());

    expect(computo.salarioUsado).toBe(12_942);
    expect(computo.parametros).toMatchObject({ diasDeGoce: 14, diasDeLaVentana: 91 });
    expect(vacaciones(jornalConGoce({ goces: [] })).salarioUsado).toBe(10_951);
  });

  it('un día suspendido y gozado a la vez se cuenta una sola vez', () => {
    const computo = vacaciones(jornalConGoce({ anotaciones: [suspendidoUnDia('2027-05-04')] }));

    expect(computo.salarioUsado).toBe(12_942);
  });

  it('a sueldo, el goce no vuelve negativo lo extraordinario: Q140.00 y no Q113.56', () => {
    const sueldo = 420_000;
    const historial = [
      { desde: '2027-01-01', hasta: '2027-01-31', baseOrdinaria: sueldo, baseVacaciones: sueldo },
      { desde: '2027-02-01', hasta: '2027-02-28', baseOrdinaria: sueldo, baseVacaciones: 182_000, gozado: 238_000 },
      { desde: '2027-03-01', hasta: '2027-03-31', baseOrdinaria: sueldo, baseVacaciones: sueldo },
    ];
    const goce = { desde: '2027-02-01', hasta: '2027-02-17', dias: '15.00', saleDeLaVentana: true };
    const computo = vacaciones(
      entradaDeGoce({
        fechaDeFin: '2027-03-31',
        antiguedadDesde: '2026-06-01',
        historial,
        goces: [goce],
        salarioMensualVigente: sueldo,
      }),
    );

    expect(computo.salarioUsado).toBe(14_000);
    expect(computo.salarioAlternativo).toBe(14_000);
  });

  it('con todo el tramo gozado vale el último salario ordinario', () => {
    const computo = vacaciones(
      entradaDeGoce({
        antiguedadDesde: '2027-07-01',
        historial: [],
        salarioPactado: { unidad: 'mes', monto: 420_000 },
        goces: [{ desde: '2027-07-01', hasta: '2027-07-11', dias: '9.00', saleDeLaVentana: true }],
      }),
    );

    expect(computo.salarioUsado).toBe(14_000);
  });

  it('el goce con su sueldo resta días pero no sale de la ventana', () => {
    const conSuSueldo = { ...GOCE_DE_MAYO, saleDeLaVentana: false };
    const computo = vacaciones(jornalConGoce({ goces: [conSuSueldo] }));

    expect(computo.salarioUsado).toBe(10_951);
    expect(computo.diasGozados).toBe('12.00');
  });
});

describe('los días hábiles que restan del derecho', () => {
  it('se restan los hábiles una sola vez: 3 días de los 15 más lo proporcional', () => {
    const conSaldo = vacaciones(jornalConGoce());
    const sinGoce = vacaciones(jornalConGoce({ goces: [] }));

    expect(Number(sinGoce.parametros['diasPagados']) - Number(conSaldo.parametros['diasPagados'])).toBe(12);
  });

  it('quien cesa a mitad del goce ya pagado: restan los 15 hábiles aunque termine después', () => {
    const goce = { desde: '2027-07-05', hasta: '2027-07-21', dias: '15.00', saleDeLaVentana: true };

    expect(vacaciones(jornalConGoce({ goces: [goce] })).diasGozados).toBe('15.00');
    const posterior = { ...goce, desde: '2027-07-12' };
    expect(vacaciones(jornalConGoce({ goces: [posterior] })).diasGozados).toBe('0.00');
  });

  it('lo ya pagado antes de empezar en Arrancar no resta', () => {
    const computo = vacaciones(jornalConGoce({ goces: [{ ...GOCE_DE_MAYO, noRestaDelDerecho: true }] }));

    expect(computo.diasGozados).toBe('0.00');
    expect(computo.salarioUsado).toBe(12_942);
  });
});

describe('las vacaciones del finiquito no bajan del salario mínimo', () => {
  it('con un mínimo de Q140 al día, el promedio de Q129.42 sube', () => {
    const computo = vacaciones(jornalConGoce({ pisoDeVacaciones: fraccion(14_000) }));

    expect(computo).toMatchObject({ salarioUsado: 14_000, parametros: { subidoAlMinimo: true } });
    expect(avisosDelMinimo([computo])).toEqual([{ codigo: 'diario_subido_al_minimo', detalle: null }]);
    expect(avisosDelMinimo([vacaciones(jornalConGoce())])).toEqual([]);
  });

  it.each([
    ['76 fechas anotadas de 78 hábiles (dos asuetos)', fechasHabiles().filter((f) => !ASUETOS.includes(f))],
    ['todo el destajo anotado en una fecha por semana', fechasHabiles().filter((_, i) => i % 6 === 0)],
  ])('el piso va completo con %s: Q124.00 sube a Q126.36 y 17 días son Q2,148.12', (_, fechas) => {
    const historial = [
      { desde: '2026-09-12', hasta: '2026-12-11', baseOrdinaria: 1_116_000, baseVacaciones: 1_116_000 },
    ];
    const anotaciones = fechas.map((fecha) => ({ fecha, cantidad: '1', suspension: false, fechaAncla: '2026-01-05' }));
    const datos = { fechaDeFin: '2026-12-11', antiguedadDesde: '2025-12-12', historial, anotaciones };

    expect(vacaciones(entradaDeGoce(datos)).salarioUsado).toBe(12_400);
    const computo = vacaciones(entradaDeGoce({ ...datos, pisoDeVacaciones: fraccion(12_636) }));
    expect(computo.salarioUsado).toBe(12_636);
    expect(computo.salarioUsado * 17).toBe(214_812);
  });
});
