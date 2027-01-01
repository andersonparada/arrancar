import { describe, expect, it } from 'vitest';
import { comisionDel, entradaDelAsueto, JORNAL, pagada, reciboCon, SUELDO } from './asueto-de-comision.soporte.js';
import { asuetoDe, comisionDe, JUNIO, SOLO_COMISION } from './comisiones.soporte.js';
import { codigosDeAviso, montoDe, novedadDe } from './entrada-de-ejemplo.soporte.js';
import type { NovedadDeCalculo } from './entrada.js';

const SEGUNDA = { desde: '2027-06-16', hasta: '2027-06-30' };
const ASUETO = '2027-06-30';
const deJunio = (monto: string, fecha = ASUETO) => comisionDel(comisionDe(fecha, monto), JUNIO);
const cifras = (recibo: ReturnType<typeof reciboCon>) => ({
  asueto: montoDe(recibo, 'ASUETO_COMIS'),
  sexta: montoDe(recibo, 'SEPTIMO_COMIS') - Math.round(montoDe(recibo, 'COMISION') / 6),
});
const CIENTO_CUARENTA = { asueto: 12_000, sexta: 2_000 };
const dias = (cuantos: number): NovedadDeCalculo[] =>
  Array.from({ length: cuantos }, (_, i) => novedadDe({ fecha: `2027-06-${String(i + 1).padStart(2, '0')}` }));

describe('el asueto sale del período en que se ganó la comisión (PL-COM-d)', () => {
  it.each([
    ['la quincena del 16 al 30', { periodo: SEGUNDA, periodicidad: 'quincenal' }],
    ['la semana del 28 de junio al 4 de julio', { periodo: { desde: '2027-06-28', hasta: '2027-07-04' } }],
    ['la mensual de julio', { periodo: { desde: '2027-07-01', hasta: '2027-07-31' } }],
  ] as const)('Q3,000.00 de junio en %s: Q140.00', (_, planilla) => {
    const entrada = entradaDelAsueto({ ...planilla, novedades: [deJunio('3000.00', planilla.periodo.hasta)] });

    expect(cifras(reciboCon(entrada))).toEqual(CIENTO_CUARENTA);
  });

  it('septiembre, con el asueto el 15 y la comisión anotada en la segunda quincena', () => {
    const septiembre = { desde: '2027-09-01', hasta: '2027-09-30' };
    const entrada = entradaDelAsueto({
      periodo: { desde: '2027-09-16', hasta: '2027-09-30' },
      periodicidad: 'quincenal',
      asuetos: [asuetoDe('2027-09-15')],
      novedades: [comisionDel(comisionDe('2027-09-30', '3000.00'), septiembre)],
    });

    expect(cifras(reciboCon(entrada))).toEqual(CIENTO_CUARENTA);
  });

  it('junio en dos partes: la segunda suma la que ya pagó la primera', () => {
    const entrada = entradaDelAsueto({
      periodo: SEGUNDA,
      novedades: [deJunio('2000.00')],
      comisiones: [pagada(JUNIO, 100_000)],
    });

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(12_000);
  });

  it('una complementaria con Q500.00 más paga solo la diferencia: Q23.33', () => {
    const entrada = entradaDelAsueto({
      periodo: JUNIO,
      complementaria: true,
      novedades: [deJunio('500.00')],
      comisiones: [pagada(JUNIO, 300_000)],
      asuetosPagados: new Map([[ASUETO, 12_000]]),
    });

    expect(cifras(reciboCon(entrada))).toEqual({ asueto: 2_000, sexta: 333 });
  });

  it('lo pagado de más no se descuenta: se avisa', () => {
    const entrada = entradaDelAsueto({
      periodo: JUNIO,
      novedades: [deJunio('500.00')],
      asuetosPagados: new Map([[ASUETO, 90_000]]),
    });

    const recibo = reciboCon(entrada);

    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(0);
    expect(codigosDeAviso(recibo)).toContain('comision_asueto_de_mas');
  });

  it('no suma las comisiones de un recibo que avisó que no calculaba el asueto', () => {
    const entrada = entradaDelAsueto({
      periodo: SEGUNDA,
      novedades: [deJunio('2000.00')],
      comisiones: [pagada(JUNIO, 100_000, true)],
    });

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(8_000);
  });

  it('con el mes sin terminar cuenta hasta el fin de la planilla y lo avisa', () => {
    const entrada = entradaDelAsueto({
      periodo: { desde: '2027-06-01', hasta: '2027-06-15' },
      asuetos: [asuetoDe('2027-06-07')],
      novedades: [comisionDel(comisionDe('2027-06-15', '1100.00'), JUNIO)],
    });

    const recibo = reciboCon(entrada);

    // Del 1 al 15 de junio hay 13 laborables; menos el asueto, 12.
    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(9_167);
    expect(codigosDeAviso(recibo)).toContain('comision_asueto_mes_abierto');
  });

  it('un mes con dos asuetos a quien tiene sueldo y comisión: una línea por cada uno', () => {
    const entrada = entradaDelAsueto({
      periodo: JUNIO,
      asuetos: [asuetoDe('2027-06-18'), asuetoDe(ASUETO)],
      novedades: [deJunio('3000.00')],
    });

    // 26 laborables menos 2 asuetos: 24 días, Q125.00 por cada uno y una sola sexta parte.
    expect(cifras(reciboCon(entrada))).toEqual({ asueto: 25_000, sexta: 4_167 });
  });
});

describe('la comisión de una semana paga el asueto de la siguiente (CT art. 129)', () => {
  const SEMANA = { desde: '2027-06-28', hasta: '2027-07-04' };
  const ANTERIOR = { desde: '2027-06-21', hasta: '2027-06-27' };
  const esta = comisionDel(comisionDe('2027-07-03', '500.00'), SEMANA);

  it('Q900.00 la anterior y Q500.00 la del asueto: Q175.00', () => {
    const entrada = entradaDelAsueto({
      periodo: SEMANA,
      periodicidad: 'semanal',
      novedades: [esta],
      comisiones: [pagada(ANTERIOR, 90_000)],
    });

    expect(cifras(reciboCon(entrada))).toEqual({ asueto: 15_000, sexta: 2_500 });
  });

  it('a quien entró esa semana, con la de la propia semana', () => {
    const entrada = entradaDelAsueto({ periodo: SEMANA, periodicidad: 'semanal', novedades: [esta] }, SEMANA.desde);

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(10_000);
  });
});

describe('el divisor son los días trabajados (PL-COM-d)', () => {
  const comision = deJunio('3000.00');

  it.each([
    ['anota dos días de destajo', dias(2)],
    ['no anota ninguno', []],
  ])('un mixto con sueldo por mes que %s: Q140.00', (_, anotados) => {
    const entrada = entradaDelAsueto({
      periodo: JUNIO,
      condicion: { ...SUELDO, tipoDePago: 'mixto' },
      novedades: [...anotados, comision],
    });

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(12_000);
  });

  it.each([
    ['con 20 días anotados', dias(20), comision],
    ['sin anotar, declarando 20', [], { ...comision, diasTrabajados: '20' }],
  ])('un jornalero %s: Q150.00', (_, anotados, conComision) => {
    const entrada = entradaDelAsueto({ periodo: JUNIO, condicion: JORNAL, novedades: [...anotados, conComision] });

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(15_000);
  });

  it('sin días anotados ni declarados no adivina: no paga y dice de qué días', () => {
    const recibo = reciboCon(entradaDelAsueto({ periodo: JUNIO, condicion: JORNAL, novedades: [comision] }));

    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(0);
    expect(recibo.avisos).toContainEqual({ codigo: 'comision_asueto_sin_dias', detalle: '2027-06-01/2027-06-30' });
  });

  it('con pocos días anotados paga entre ellos y pide confirmarlo', () => {
    const entrada = entradaDelAsueto({ periodo: JUNIO, condicion: JORNAL, novedades: [...dias(2), comision] });

    const recibo = reciboCon(entrada);

    expect(montoDe(recibo, 'ASUETO_COMIS')).toBe(150_000);
    expect(recibo.avisos).toContainEqual({ codigo: 'comision_asueto_pocos_dias', detalle: '2.00' });
  });

  it('la complementaria resta las faltas que ya tomó la ordinaria: 3,000 entre 23', () => {
    const faltas = novedadDe({
      fecha: '2027-06-01',
      clase: 'ausencia',
      motivoDeAusencia: 'injustificada',
      cantidad: '2',
    });
    const entrada = entradaDelAsueto({
      periodo: JUNIO,
      complementaria: true,
      novedades: [comision],
      yaTomadas: [faltas],
    });

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(13_043);
  });

  it('los días de un goce salen del divisor y su asueto no se paga aparte', () => {
    const goce = novedadDe({ fecha: ASUETO, clase: 'ausencia', motivoDeAusencia: 'vacaciones', cantidad: '3' });
    const entrada = entradaDelAsueto({ periodo: JUNIO, novedades: [comision], yaTomadas: [goce] });

    expect(montoDe(reciboCon(entrada), 'ASUETO_COMIS')).toBe(0);
  });
});

describe('los avisos del asueto de la comisión', () => {
  const quincena = { periodo: SEGUNDA, periodicidad: 'quincenal' } as const;

  it('apagado avisa aunque el asueto del período ganado no caiga en la planilla', () => {
    const entrada = entradaDelAsueto({
      periodo: { desde: '2027-07-01', hasta: '2027-07-31' },
      novedades: [comisionDel(comisionDe('2027-07-31', '3000.00'), JUNIO)],
      encendido: false,
    });

    expect(codigosDeAviso(reciboCon(entrada))).toContain('comision_sin_asueto');
  });

  it('a quien tiene sueldo le recuerda quitar lo que anotó a mano; a solo comisión, no', () => {
    const conSueldo = entradaDelAsueto({ ...quincena, novedades: [deJunio('600.00')] });
    const soloComision = entradaDelAsueto({ ...quincena, condicion: SOLO_COMISION, novedades: [deJunio('600.00')] });

    expect(codigosDeAviso(reciboCon(conSueldo))).toContain('comision_asueto_a_mano');
    expect(codigosDeAviso(reciboCon(soloComision))).not.toContain('comision_asueto_a_mano');
  });
});
