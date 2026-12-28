import { describe, expect, it } from 'vitest';
import { montoDe, type reciboDe } from './entrada-de-ejemplo.soporte.js';
import {
  asueto,
  DESTAJO,
  enDiciembre,
  enRecargo,
  JORNAL,
  POR_HORA,
  primeraQuincena,
  reciboDeQuincena,
  segundaQuincena,
  type Persona,
} from './promedio-del-asueto.soporte.js';

type Recibo = ReturnType<typeof reciboDe>;

const ingresos = ({ lineas }: Recibo): number =>
  lineas.filter(({ tipo }) => tipo === 'ingreso').reduce((suma, { monto }) => suma + monto, 0);

const asuetoDel = ({ lineas }: Recibo, dia: number): number | undefined =>
  lineas.find((linea) => linea.fechaDelAsueto === enDiciembre(dia))?.monto;

/** Quién, qué día trabajó con recargo, si trabajó la mañana del 14, y sus cifras en centavos. */
const CASOS = [
  { quien: 'Ana, a jornal, trabajó el 9', persona: JORNAL, recargado: 9, manana: true },
  { quien: 'Beto, a jornal, trabajó el domingo 13', persona: JORNAL, recargado: 13, manana: true },
  { quien: 'Hugo, por hora, trabajó el 9', persona: POR_HORA, recargado: 9, manana: false },
  { quien: 'Dino, a destajo, trabajó el 9', persona: DESTAJO, recargado: 9, manana: false },
];

const CIFRAS = [
  { total: 239_028, medio: 8_000, feria: 16_000 },
  { total: 239_028, medio: 8_000, feria: 16_000 },
  { total: 232_211, medio: 8_000, feria: 16_000 },
  { total: 359_694, medio: 13_000, feria: 26_000 },
];

describe('el promedio del asueto cuando la semana anterior tuvo trabajo con recargo (QA-15)', () => {
  it.each(CASOS.map((caso, i) => ({ ...caso, ...CIFRAS[i]! })))('$quien', (caso) => {
    const { persona, recargado, manana } = caso;
    const primera = reciboDeQuincena(primeraQuincena(persona, recargado, { manana }));
    const segunda = reciboDeQuincena(segundaQuincena(persona, recargado));

    expect(asuetoDel(primera, 14)).toBe(caso.medio);
    expect(ingresos(primera)).toBe(caso.total);
    expect(asuetoDel(segunda, 20)).toBe(caso.feria);
  });

  it('el descanso trabajado en una semana incompleta suma el séptimo y cuenta su fecha: Q168.00', () => {
    const comunes = [7, 8, 9].map((dia) => JORNAL.dia(enDiciembre(dia)));
    const recibo = reciboDeQuincena({
      persona: JORNAL,
      novedades: [...comunes, enRecargo(enDiciembre(13))],
      novedadesPrevias: [],
      asuetos: [asueto(14)],
    });

    expect(asuetoDel(recibo, 14)).toBe(16_800);
  });

  it('el medio asueto trabajado es una sola fecha: mañana, medio asueto y recargo de la tarde', () => {
    const recibo = reciboDeQuincena({
      persona: JORNAL,
      novedades: [JORNAL.dia(enDiciembre(7), true), enRecargo(enDiciembre(7), '4.00')],
      novedadesPrevias: [JORNAL.dia('2026-11-30')],
      asuetos: [asueto(7, true), asueto(14)],
    });

    expect(asuetoDel(recibo, 14)).toBe(22_400);
  });

  it('quien solo trabajó un asueto de ley esa semana tiene la parte del séptimo', () => {
    const recibo = reciboDeQuincena({
      persona: JORNAL,
      periodo: { desde: enDiciembre(7), hasta: enDiciembre(13) },
      novedades: [enRecargo(enDiciembre(9))],
      novedadesPrevias: [JORNAL.dia('2026-11-30')],
      asuetos: [{ ...asueto(9), concedido: false }],
    });

    // (asueto Q128.00 + recargo Q192.00) entre 6.
    expect(montoDe(recibo, 'SEPTIMO')).toBe(5_333);
  });

  it('el sueldo semanal sigue con el diario de su condición aunque haya trabajado con recargo', () => {
    const semanal: Persona = {
      ...JORNAL,
      condicion: { ...JORNAL.condicion, tipoDePago: 'sueldo', salarioBase: 70_000, unidadDelSalario: 'semana' },
    };
    const recibo = reciboDeQuincena({
      persona: semanal,
      novedades: [enRecargo(enDiciembre(9))],
      novedadesPrevias: [],
      asuetos: [asueto(9), asueto(14)],
    });

    expect(asuetoDel(recibo, 14)).toBe(asuetoDel(recibo, 9));
  });
});

describe('el asueto de la semana anterior en el promedio', () => {
  const sinSemanaPrevia = (asuetoPorFecha: Map<string, number>) =>
    reciboDeQuincena({
      persona: DESTAJO,
      periodo: { desde: enDiciembre(14), hasta: enDiciembre(20) },
      novedades: [],
      novedadesPrevias: [DESTAJO.dia(enDiciembre(7))],
      asuetos: [asueto(9), asueto(14)],
      yaPagado: { asuetoPorFecha },
    });

  it('a destajo, el que no se sabe cuánto vale queda fuera de la suma y del divisor', () => {
    expect(asuetoDel(sinSemanaPrevia(new Map()), 14)).toBe(19_500);
  });

  it('entra por lo que de verdad pagó la planilla aprobada', () => {
    const pagado = new Map([[enDiciembre(9), 30_000]]);

    // (30 cajas × Q6.50 + Q300.00) entre 2 fechas.
    expect(asuetoDel(sinSemanaPrevia(pagado), 14)).toBe(24_750);
  });
});
