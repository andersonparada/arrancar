import { describe, expect, it } from 'vitest';
import { calcularFiniquito } from '../dominio/calculo/finiquito/finiquito.js';
import type {
  ComputoDeFiniquito,
  EntradaDeFiniquito,
  ReciboHistorico,
  RelacionEnCadena,
} from '../dominio/calculo/finiquito/tipos.js';
import { entradaDeFiniquito, type CifrasLeidasParaElFiniquito } from './armador-de-finiquito.js';
import type { PoliticaDeFiniquito, RelacionPorLiquidar } from './puertos/puertos-de-finiquito.js';

/**
 * ENERO-1 y ENERO-2: finiquitos completos de las semanas que una relación no llena, con las cifras del contador. Jornal de
 * Q128 y séptimo entre seis; la semana es la del lunes 1 al domingo 7 de marzo de 2027.
 */
const CIFRAS: CifrasLeidasParaElFiniquito = {
  aguinaldoPct: '100.0000',
  bono14Pct: '100.0000',
  vacacionesDiasPorAnio: '15.0000',
  periodosAnterioresMaximos: '2.0000',
  mesesDelPromedioAgricola: 3,
  mesesDelPromedioGeneral: 12,
};

const POLITICA: PoliticaDeFiniquito = {
  habilitado: true,
  prestaciones: ['aguinaldo', 'bono_14', 'vacaciones'],
  baseDeAguinaldoYBono14: 'max_vigente_o_promedio',
  periodoAnterior: 'ventana_o_historial',
  divisorAnual: 365,
  divisorDelSeptimo: 6,
  empresaAgricola: 'si',
};

type Salario = Pick<RelacionPorLiquidar, 'tipoDePago' | 'unidadDelSalario' | 'salarioBase'>;

const JORNAL: Salario = { tipoDePago: 'jornal', unidadDelSalario: 'dia', salarioBase: 12_800 };
const DESTAJO: Salario = { tipoDePago: 'destajo', unidadDelSalario: null, salarioBase: null };
const SUELDO: Salario = { tipoDePago: 'sueldo', unidadDelSalario: 'mes', salarioBase: 400_000 };

const tramo = (relacionId: string, desde: string, hasta: string) => ({ relacionId, desde, hasta });

/** Lo que se liquida: la última relación de `cadena`, desde la primera de ella. */
function finiquito(
  cadena: RelacionEnCadena[],
  recibos: ReciboHistorico[],
  { salario = JORNAL, anotaciones = [] as EntradaDeFiniquito['anotaciones'] } = {},
) {
  const [primera, ultima] = [cadena[0]!, cadena.at(-1)!];
  const relacion = {
    relacionId: ultima.relacionId,
    fechaDeFin: ultima.hasta!,
    antiguedadDesde: primera.desde,
    actividad: 'agricola' as const,
    ...salario,
    condiciones: [{ vigenteDesde: ultima.desde, ...salario }],
    condicionesDeLaCadena: [],
    cadena,
  };
  const historial = { recibos, pagos: [], goces: [], provisiones: [], anotaciones: [...(anotaciones ?? [])] };
  const { computos } = calcularFiniquito(
    entradaDeFiniquito(relacion, { historial, politica: POLITICA, cifras: CIFRAS }),
  );
  /** El del período que corría al terminar (el último). */
  const de = (prestacion: ComputoDeFiniquito['prestacion']) =>
    computos
      .filter((c) => c.prestacion === prestacion)
      .sort((x, y) => x.computoDesde.localeCompare(y.computoDesde))
      .at(-1)!;
  return { aguinaldo: de('aguinaldo'), bono14: de('bono_14'), vacaciones: de('vacaciones') };
}

const semana = (relacionId: string, base: number, tramos?: ReciboHistorico['tramosCubiertos']): ReciboHistorico => ({
  relacionId,
  desde: '2027-03-01',
  hasta: '2027-03-07',
  baseOrdinaria: base,
  baseVacaciones: base,
  ...(tramos && { tramosCubiertos: tramos }),
});

const cifras = ({ aguinaldo, bono14 }: ReturnType<typeof finiquito>) => [
  aguinaldo.baseDeLaVentana,
  aguinaldo.monto,
  bono14.monto,
];

describe('finiquitos de la semana que la relación no llena (casos 4 y 6 y sueldo fijo)', () => {
  it('caso 4: entra el miércoles y se va el viernes', () => {
    const resultado = finiquito([tramo('a', '2027-03-03', '2027-03-05')], [semana('a', 44_800)]);

    expect(cifras(resultado)).toEqual([44_800, 3_733, 3_733]);
    expect(resultado.vacaciones.monto).toBe(1_841);
  });

  it('caso 6: trabaja el lunes, lo suspenden martes y miércoles y se va el miércoles', () => {
    const anotaciones = ['2027-03-02', '2027-03-03'].map((fecha) => ({
      fecha,
      cantidad: null,
      suspension: true,
      fechaAncla: '2027-03-01',
    }));

    const resultado = finiquito([tramo('a', '2027-03-01', '2027-03-03')], [semana('a', 14_933)], { anotaciones });

    expect(cifras(resultado).slice(1)).toEqual([3_733, 3_733]);
  });

  it('sueldo de Q4,000 del 1 de diciembre al 3 de marzo: gana lo devengado (Q1,033.33)', () => {
    const mes = (desde: string, hasta: string, base: number): ReciboHistorico => ({
      relacionId: 'a',
      desde,
      hasta,
      baseOrdinaria: base,
      baseVacaciones: base,
    });
    const recibos = [
      mes('2026-12-01', '2026-12-31', 400_000),
      mes('2027-01-01', '2027-01-31', 400_000),
      mes('2027-02-01', '2027-02-28', 400_000),
      mes('2027-03-01', '2027-03-31', 40_000),
    ];

    const resultado = finiquito([tramo('a', '2026-12-01', '2027-03-03')], recibos, { salario: SUELDO });

    expect(resultado.aguinaldo.monto).toBe(103_333);
  });
});

describe('(A) recontratado con antigüedad cortada y un recibo por relación', () => {
  const primero = semana('a', 44_800);
  const segundo = semana('b', 44_800);

  it('los Q448 de la primera no entran en el finiquito de la segunda', () => {
    const resultado = finiquito([tramo('b', '2027-03-04', '2027-03-06')], [primero, segundo]);

    expect(cifras(resultado)).toEqual([44_800, 3_733, 3_733]);
  });

  it('ni los de la segunda en el de la primera', () => {
    const resultado = finiquito([tramo('a', '2027-03-01', '2027-03-03')], [primero, segundo]);

    expect(cifras(resultado)).toEqual([44_800, 3_733, 3_733]);
  });
});

describe('(B) se fue y volvió en la misma semana, con un solo recibo de Q746.67', () => {
  const primera = tramo('a', '2027-03-01', '2027-03-02');
  const segunda = tramo('b', '2027-03-04', '2027-03-06');
  const recibo = semana('b', 74_667, [primera, segunda]);

  it('antigüedad conservada: Q298.67 en el finiquito de la primera y todo en el de la segunda', () => {
    expect(cifras(finiquito([primera], [recibo]))).toEqual([29_867, 2_489, 2_489]);
    expect(cifras(finiquito([primera, segunda], [recibo]))).toEqual([74_667, 6_222, 6_222]);
  });

  it('antigüedad cortada: Q298.67 a la primera y Q448.00 a la segunda', () => {
    expect(cifras(finiquito([primera], [recibo]))[0]).toBe(29_867);
    expect(cifras(finiquito([segunda], [recibo]))).toEqual([44_800, 3_733, 3_733]);
  });

  it('si la segunda termina el sábado, ya aprobada la semana con ella vigente, conserva sus 4/6', () => {
    const vigenteAlAprobar = semana('b', 74_667, [primera, tramo('b', '2027-03-04', '2027-03-07')]);

    expect(cifras(finiquito([primera], [vigenteAlAprobar]))).toEqual([24_889, 2_074, 2_074]);
    expect(cifras(finiquito([segunda], [vigenteAlAprobar]))).toEqual([49_778, 4_148, 4_148]);
    expect(cifras(finiquito([primera, segunda], [vigenteAlAprobar]))).toEqual([74_667, 6_222, 6_222]);
  });

  it('con tres relaciones, la última vigente al calcular, las tres suman el recibo', () => {
    const cadena = [primera, tramo('b', '2027-03-03', '2027-03-04'), tramo('c', '2027-03-06', '2027-03-06')];
    const recibos = [semana('c', 74_667, [cadena[0]!, cadena[1]!, tramo('c', '2027-03-06', '2027-03-07')])];

    for (const sola of cadena) expect(cifras(finiquito([sola], recibos))[0]).toBe(24_889);
    expect(cifras(finiquito(cadena, recibos))).toEqual([74_667, 6_222, 6_222]);
  });

  it('si la semana se aprobó antes de que volviera, el recibo es solo de la primera', () => {
    const soloLaPrimera = semana('a', 29_867);

    expect(cifras(finiquito([primera], [soloLaPrimera]))[0]).toBe(29_867);
  });
});

describe('(C) destajo suspendido el resto del período', () => {
  it('el último recibo se divide entre sus 4 días y no entre 7: Bono 14 de Q387.50', () => {
    const recibo: ReciboHistorico = {
      relacionId: 'a',
      desde: '2027-06-21',
      hasta: '2027-06-27',
      baseOrdinaria: 60_000,
      baseVacaciones: 60_000,
    };
    const anotaciones = [{ fecha: '2027-06-28', cantidad: '34', suspension: true, fechaAncla: '2027-06-21' }];

    const resultado = finiquito([tramo('a', '2027-06-24', '2027-07-31')], [recibo], { salario: DESTAJO, anotaciones });

    expect(resultado.bono14.monto).toBe(38_750);
  });

  /** Destajo de Q600 en la semana del lunes 21 al domingo 27 de junio; sale el 31 de julio. */
  const bono14ConSuspensionDesde = (fecha: string, dias: string) => {
    const recibo = { relacionId: 'a', desde: '2027-06-21', hasta: '2027-06-27' };
    const anotaciones = [{ fecha, cantidad: dias, suspension: true, fechaAncla: '2027-06-21' }];
    return finiquito(
      [tramo('a', '2027-01-04', '2027-07-31')],
      [{ ...recibo, baseOrdinaria: 60_000, baseVacaciones: 60_000 }],
      { salario: DESTAJO, anotaciones },
    ).bono14.monto;
  };

  it('suspendido desde el jueves: los Q600 se ganaron en 3 días, Bono 14 de Q516.67', () => {
    expect(bono14ConSuspensionDesde('2027-06-24', '38')).toBe(51_667);
  });

  it('si no queda ningún día sin suspender en el recibo, se divide entre los ganados', () => {
    expect(bono14ConSuspensionDesde('2027-06-21', '41')).toBe(22_143);
  });
});
