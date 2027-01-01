/**
 * PL-COM-e: los tres ejemplos de los dictámenes (goce del 3 al 19 de agosto de 2026, 17 días, sueldo de Q4,000.00) y la
 * prueba de control: «con su sueldo» más complemento da lo mismo que «en planilla».
 */
import { describe, expect, it } from 'vitest';
import {
  CATALOGO,
  CONDICION_DE_SUELDO,
  asignadoDe,
  conceptoDe,
  entradaDeEjemplo,
  reciboDe,
  tramoDe,
} from '../calculo/entrada-de-ejemplo.soporte.js';
import { devengadoDeComplementos } from '../../aplicacion/complementos-en-el-recibo.js';
import { finiquito } from '../calculo/finiquito/comisiones.soporte.js';
import { sumarMeses } from '../calculo/finiquito/fechas.js';
import { sumaEnLaVentana } from '../calculo/finiquito/promedios.js';
import { reciboDeFiniquito } from '../calculo/finiquito/recibo-de-finiquito.js';
import type { ReciboHistorico } from '../calculo/finiquito/tipos.js';
import { aEntero } from '../calculo/fraccion.js';
import { lineaDe } from '../calculo/lineas.js';
import {
  calcularReciboDeComplemento,
  calcularReciboDeVacaciones,
  lineaDeComplemento,
} from '../calculo/recibo-de-vacaciones.js';
import type { ReciboCalculado } from '../calculo/salida.js';
import { sumarDias } from '../periodos-de-planilla.js';
import {
  complementoDelGoce,
  hayDiasSinSueldoPagado,
  sinElSueldoDeLosGoces,
  sueldoPagadoDeLosDias,
} from './complemento-del-goce.js';
import { diarioDelGoce } from './diario-del-goce.js';

const FECHAS = Array.from({ length: 17 }, (_, i) => sumarDias('2026-08-03', i));
const AGOSTO = { desde: '2026-08-01', hasta: '2026-08-31' };
const GOCE = { desde: '2026-08-03', hasta: '2026-08-19' };

const agosto: ReciboHistorico = {
  ...AGOSTO,
  baseOrdinaria: 400_000,
  baseVacaciones: 400_000,
  sueldo: 400_000,
  diasPagados: '30.00',
};

/** Los doce meses antes del aniversario del 1 de julio de 2026. */
const doceMeses = (de: (mes: number) => Pick<ReciboHistorico, 'baseOrdinaria' | 'baseVacaciones' | 'comision'>) =>
  Array.from({ length: 12 }, (_, i): ReciboHistorico => {
    const desde = sumarMeses('2025-07-01', i);
    return { desde, hasta: sumarDias(sumarMeses(desde, 1), -1), ...de(i) };
  });

const conComision = (total: number) => () => ({
  baseOrdinaria: total,
  baseVacaciones: total,
  comision: total - 400_000,
});

const conHorasExtra = () => ({ baseOrdinaria: 400_000, baseVacaciones: 460_000 });

function diario(historial: ReciboHistorico[], meses = 12) {
  const base = finiquito({ sueldo: 400_000, totales: [] }, { fechaDeFin: '2026-06-30', historial });
  const configuracion = { ...base.configuracion, mesesDelPromedioDeVacaciones: meses };
  return diarioDelGoce({
    entrada: { ...base, configuracion, salarioPactado: { unidad: 'mes', monto: 400_000 } },
    fechas: FECHAS.map((fecha) => ({ fecha, piso: null })),
    conElMayor: false,
  });
}

const EJEMPLOS = [
  ['con comisión, no agrícola', { historial: doceMeses(conComision(680_000)), meses: 12, total: 385_333 }],
  ['con comisión, agrícola', { historial: doceMeses(conComision(610_000)), meses: 3, total: 345_667 }],
  ['sin comisión, con horas extra', { historial: doceMeses(conHorasExtra), meses: 12, total: 260_667 }],
] as const;

const complementoDe = (ejemplo: (typeof EJEMPLOS)[number][1]) =>
  complementoDelGoce(diario(ejemplo.historial, ejemplo.meses), { recibos: [agosto], fechas: FECHAS });

const montoDe = (recibo: ReciboCalculado, clave: string): number =>
  recibo.lineas.filter((linea) => linea.claveDeSistema === clave).reduce((suma, { monto }) => suma + monto, 0);

const sueldo = () => [asignadoDe('sueldo_ordinario')];
const entradaDe = (periodo: { desde: string; hasta: string }) =>
  entradaDeEjemplo({ periodo, tramos: [tramoDe(periodo, CONDICION_DE_SUELDO, sueldo())] });

const reciboDelComplemento = (monto: number) =>
  calcularReciboDeComplemento(entradaDe(GOCE), {
    novedadId: 'goce',
    primerDia: GOCE.desde,
    monto,
    fechaDePago: '2026-08-02',
    avisos: [],
  });

describe('el complemento de las vacaciones «con su sueldo»', () => {
  it.each([
    [EJEMPLOS[0][0], EJEMPLOS[0][1], 158_667],
    [EJEMPLOS[1][0], EJEMPLOS[1][1], 119_000],
    [EJEMPLOS[2][0], EJEMPLOS[2][1], 34_000],
  ])('%s: lo que valen menos Q2,266.67 ya pagados', (_, ejemplo, complemento) => {
    expect(diario(ejemplo.historial, ejemplo.meses).total).toBe(ejemplo.total);
    expect(sueldoPagadoDeLosDias([agosto], FECHAS)).toBe(226_667);
    expect(complementoDe(ejemplo)).toBe(complemento);
  });

  it('el recibo lleva una línea sin días, sus cuotas y provisiones, y pide revisar el ISR', () => {
    const recibo = reciboDelComplemento(158_667);

    expect(montoDe(recibo, 'complemento_de_vacaciones')).toBe(158_667);
    expect(montoDe(recibo, 'igss_laboral')).toBe(7_664);
    expect(montoDe(recibo, 'igss_patronal')).toBe(16_930);
    expect(montoDe(recibo, 'irtra')).toBe(1_587);
    expect(montoDe(recibo, 'intecap')).toBe(1_587);
    expect(montoDe(recibo, 'provision_aguinaldo')).toBe(13_222);
    expect(montoDe(recibo, 'provision_bono_14')).toBe(13_222);
    expect(montoDe(recibo, 'provision_vacaciones')).toBe(6_611);
    expect(montoDe(recibo, 'bonificacion_incentivo')).toBe(0);
    expect(recibo.neto).toBe(151_003);
    expect(recibo.diasPagados).toBe('0.00');
    expect(recibo.avisos.map(({ codigo }) => codigo)).toContain('complemento_revise_isr');
  });

  it('a quien el promedio no le pasa del sueldo no se le debe nada', () => {
    const sinExtras = doceMeses(() => ({ baseOrdinaria: 400_000, baseVacaciones: 400_000 }));

    expect(complementoDelGoce(diario(sinExtras), { recibos: [agosto], fechas: FECHAS })).toBe(0);
  });

  it('el sueldo de una semana se reparte entre sus 7 días', () => {
    const semana = { ...agosto, desde: '2026-08-03', hasta: '2026-08-09', sueldo: 70_000, diasPagados: '7.00' };

    expect(sueldoPagadoDeLosDias([semana], FECHAS.slice(0, 3))).toBe(30_000);
    expect(sueldoPagadoDeLosDias([semana], FECHAS)).toBe(70_000);
  });

  it('esos días salen del promedio del año siguiente con su sueldo, como si se pagaran en planilla', () => {
    const [recibo] = sinElSueldoDeLosGoces([agosto], FECHAS);

    expect(recibo).toMatchObject({ baseOrdinaria: 400_000, baseVacaciones: 173_333, gozado: 226_667 });
  });
});

describe('el complemento que entra en el finiquito', () => {
  it('cotiza al IGSS; las vacaciones compensadas del mismo recibo, no', () => {
    const entrada = entradaDe(GOCE);
    const compensadas = lineaDe(conceptoDe('vacaciones_compensadas'), { monto: 200_000, origen: 'sistema' });
    const complemento = lineaDeComplemento(conceptoDe('complemento_de_vacaciones'), {
      monto: 158_667,
      novedadId: 'goce',
    });

    const recibo = reciboDeFiniquito({
      cuotas: { empresa: entrada.empresa, parametros: entrada.parametros, afiliadoIgss: true, conceptos: CATALOGO },
      lineas: [compensadas, complemento],
      avisos: [],
    });

    expect(montoDe(recibo, 'igss_laboral')).toBe(7_664);
  });

  it('si el goce cruza el 30 de junio, se reparte entre los dos períodos del Bono 14', () => {
    const devengado = devengadoDeComplementos(
      [{ novedadId: 'goce', desde: '2026-06-25', hasta: '2026-07-04', monto: 100_000 }],
      'relacion',
    );
    const en = (desde: string, hasta: string) =>
      aEntero(sumaEnLaVentana(devengado, { ventana: { desde, hasta }, base: 'baseOrdinaria' }));

    expect(en('2025-07-01', '2026-06-30')).toBe(60_000);
    expect(en('2026-07-01', '2027-06-30')).toBe(40_000);
  });
});

describe('prueba de control: «con su sueldo» más complemento da lo mismo que «en planilla»', () => {
  it.each(EJEMPLOS)('%s', (_, ejemplo) => {
    const { tramos } = diario(ejemplo.historial, ejemplo.meses);
    const enPlanilla = [
      reciboDe({
        ...entradaDe(AGOSTO),
        goces: new Map(FECHAS.map((fecha) => [fecha, tramos[0]!.diario])),
      }),
      calcularReciboDeVacaciones(entradaDe(GOCE), {
        novedadId: 'goce',
        tramos,
        bonificacionDelMes: new Map(),
        fechaDePago: '2026-08-02',
        avisos: [],
      }),
    ];
    const conSuSueldo = [reciboDe(entradaDe(AGOSTO)), reciboDelComplemento(complementoDe(ejemplo))];
    const suma = (recibos: ReciboCalculado[], de: (recibo: ReciboCalculado) => number) =>
      recibos.reduce((total, recibo) => total + de(recibo), 0);
    const cifras: ((recibo: ReciboCalculado) => number)[] = [
      (r) => r.neto,
      (r) => montoDe(r, 'igss_laboral'),
      (r) => montoDe(r, 'bonificacion_incentivo'),
      (r) => r.bases.seguridadSocial,
      (r) => r.bases.ordinaria,
    ];

    // Un centavo de holgura: cada planilla redondea sus líneas por aparte.
    for (const cifra of cifras)
      expect(Math.abs(suma(conSuSueldo, cifra) - suma(enPlanilla, cifra))).toBeLessThanOrEqual(1);
  });
});

describe('los días sin su sueldo pagado', () => {
  const recibo = { desde: '2027-03-01', hasta: '2027-03-07', baseOrdinaria: 1, baseVacaciones: 1, sueldo: 70_000 };

  it('los hay si un día no tiene recibo vigente o su recibo no pagó sueldo', () => {
    expect(hayDiasSinSueldoPagado([recibo], ['2027-03-07'])).toBe(false);
    expect(hayDiasSinSueldoPagado([recibo], ['2027-03-07', '2027-03-08'])).toBe(true);
    expect(hayDiasSinSueldoPagado([{ ...recibo, sueldo: 0 }], ['2027-03-02'])).toBe(true);
  });
});
