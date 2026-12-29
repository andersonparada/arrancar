import { describe, expect, it } from 'vitest';
import { sumarDias } from '../periodos-de-planilla.js';
import { CLAVES_DE_COMISION } from './comision.js';
import { asuetoDe, comisionDe, entradaDeSoloComision, JULIO, JUNIO, SOLO_COMISION } from './comisiones.soporte.js';
import {
  CATALOGO,
  codigosDeAviso,
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  asignadoDe,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  SEMANA,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { EntradaDeCalculo, NovedadDeCalculo } from './entrada.js';
import { fraccion } from './fraccion.js';
import { recalcularDependientes } from './recalculo.js';

const cifras = (entrada: EntradaDeCalculo) => {
  const recibo = reciboDe(entrada);
  const asueto = montoDe(recibo, 'ASUETO_COMIS');
  return {
    comision: montoDe(recibo, 'COMISION'),
    septimo: montoDe(recibo, 'SEPTIMO_COMIS'),
    asueto,
    complemento: montoDe(recibo, 'COMPL_COMISION'),
    total: recibo.devengado - montoDe(recibo, 'BONIF_INCENTIVO'),
  };
};

const unaFalta = (fecha: string): NovedadDeCalculo =>
  novedadDe({ fecha, clase: 'ausencia', motivoDeAusencia: 'injustificada', conceptoId: null });

describe('solo comisión en un mes sin asueto (PL-COM-a)', () => {
  it('Q3,000 de comisión: sexta parte Q500 y complemento Q822.46; neto Q4,363.69', () => {
    const entrada = entradaDeSoloComision({ novedades: [comisionDe('2027-07-31', '3000.00')] });
    const recibo = reciboDe(entrada);

    expect(cifras(entrada)).toMatchObject({ septimo: 50_000, asueto: 0, complemento: 82_246, total: 432_246 });
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(20_877);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(25_000);
    expect(recibo.neto).toBe(436_369);
    expect(montoDe(recibo, 'SEPTIMO')).toBe(0);
    expect(codigosDeAviso(recibo)).not.toContain('salario_bajo_el_minimo');
    expect(codigosDeAviso(recibo)).toContain('comision_cambia_isr');
  });

  it('una falta baja el mínimo en un día; el resto del país usa su cifra; sin ventas se paga el mínimo', () => {
    const conFalta = entradaDeSoloComision({
      novedades: [comisionDe('2027-07-31', '3000.00'), unaFalta('2027-07-05')],
    });
    const resto = entradaDeSoloComision({
      novedades: [comisionDe('2027-07-31', '3000.00')],
      minimoMensual: 412_225,
    });

    expect(cifras(conFalta)).toMatchObject({ complemento: 67_838, total: 417_838 });
    expect(cifras(resto)).toMatchObject({ complemento: 62_225, total: 412_225 });
    expect(cifras(entradaDeSoloComision())).toMatchObject({ septimo: 0, complemento: 432_246 });
  });

  it('dos comisiones llevan cada una su sexta parte, redondeada', () => {
    const novedades = [comisionDe('2027-07-10', '100.10', 'a'), comisionDe('2027-07-20', '100.10', 'b')];

    expect(cifras(entradaDeSoloComision({ novedades })).septimo).toBe(3_336);
  });

  it('en la complementaria la comisión olvidada paga su sexta parte, sin volver a completar el mínimo', () => {
    const entrada = entradaDeSoloComision({ complementaria: true, novedades: [comisionDe('2027-07-31', '600.00')] });

    expect(cifras(entrada)).toMatchObject({ septimo: 10_000, complemento: 0 });
  });
});

describe('asueto de solo comisión', () => {
  const enJunio = (monto: string) =>
    entradaDeSoloComision({
      periodo: JUNIO,
      asuetos: [asuetoDe('2027-06-30')],
      novedades: [comisionDe('2027-06-30', monto)],
    });

  it('junio: comisión entre 25 días trabajados, más su sexta parte', () => {
    expect(cifras(enJunio('3000.00'))).toEqual({
      comision: 300_000,
      septimo: 52_000,
      asueto: 12_000,
      complemento: 68_246,
      total: 432_246,
    });
    expect(cifras(enJunio('4500.00'))).toMatchObject({ septimo: 78_000, asueto: 18_000, complemento: 0 });
  });

  it('tres asuetos en marzo (entre 24 días); uno en domingo no lleva sexta parte', () => {
    const marzo = entradaDeSoloComision({
      periodo: { desde: '2027-03-01', hasta: '2027-03-31' },
      asuetos: ['2027-03-25', '2027-03-26', '2027-03-27'].map(asuetoDe),
      novedades: [comisionDe('2027-03-31', '3000.00')],
    });
    const agosto = entradaDeSoloComision({
      periodo: { desde: '2027-08-01', hasta: '2027-08-31' },
      asuetos: [asuetoDe('2027-08-15')],
      novedades: [comisionDe('2027-08-31', '3000.00')],
    });

    expect(cifras(marzo)).toMatchObject({ asueto: 37_500, septimo: 56_250, complemento: 38_496 });
    expect(cifras(agosto)).toMatchObject({ asueto: 11_538, septimo: 50_000, complemento: 70_708 });
  });

  it('quien ingresa el 16 de junio: 12 días trabajados y medio mínimo', () => {
    const tramo = tramoDe({ desde: '2027-06-16', hasta: JUNIO.hasta }, SOLO_COMISION, []);
    const entrada = { ...enJunio('900.00'), tramos: [tramo] };

    expect(cifras(entrada)).toMatchObject({ septimo: 16_250, asueto: 7_500, complemento: 102_373, total: 216_123 });
  });
});

describe('asueto de solo comisión dentro de unas vacaciones', () => {
  const goces = new Map(Array.from({ length: 12 }, (_, i) => [sumarDias('2027-12-20', i), fraccion(14_211)]));
  const diciembre = (fechas: string[]) =>
    entradaDeSoloComision({
      periodo: { desde: '2027-12-01', hasta: '2027-12-31' },
      asuetos: fechas.map(asuetoDe),
      novedades: [comisionDe('2027-12-31', '3000.00')],
      goces,
    });

  it('el que cae en el goce lo paga la planilla de vacaciones: ni el asueto ni su sexta parte', () => {
    expect(cifras(diciembre(['2027-12-24', '2027-12-25', '2027-12-31']))).toMatchObject({
      asueto: 0,
      septimo: 50_000,
    });
  });

  it('el de fuera del goce sí se paga, entre los días trabajados', () => {
    const conLosDos = cifras(diciembre(['2027-12-08', '2027-12-25']));

    expect(conLosDos).toEqual(cifras(diciembre(['2027-12-08'])));
    expect(conLosDos.asueto).toBeGreaterThan(0);
  });
});

describe('comisión de quien cobra por jornal o por semana', () => {
  const semana = (dias: number, novedades: NovedadDeCalculo[] = []) => {
    const condicion = { ...CONDICION_DE_JORNAL, salarioBase: 15_000 };
    return entradaDeJornalero({
      tramos: [tramoDe(SEMANA, condicion, [asignadoDe('jornal')])],
      novedades: [...diasDeJornal(dias), comisionDe('2026-03-07', '600.00'), ...novedades],
    });
  };

  it('suma la sexta parte de la comisión a su séptimo de siempre', () => {
    const recibo = reciboDe(semana(6));

    expect([montoDe(recibo, 'JORNAL'), montoDe(recibo, 'SEPTIMO'), montoDe(recibo, 'SEPTIMO_COMIS')]).toEqual([
      90_000, 15_000, 10_000,
    ]);
  });

  it('una falta con «se pierde el séptimo» no toca la sexta parte de la comisión', () => {
    const base = semana(5, [unaFalta('2026-03-07')]);
    const entrada = { ...base, configuracion: { ...base.configuracion, septimoConFalta: 'se_pierde' as const } };
    const recibo = reciboDe(entrada);

    expect(montoDe(recibo, 'SEPTIMO')).toBe(0);
    expect(montoDe(recibo, 'SEPTIMO_COMIS')).toBe(10_000);
  });

  it('el sueldo por semana también la paga, entre 6 aunque la semana sea de 5 días', () => {
    const condicion = { ...CONDICION_DE_SUELDO, unidadDelSalario: 'semana' as const };
    const base = entradaDeEjemplo({
      periodo: SEMANA,
      periodicidad: 'semanal',
      tramos: [tramoDe(SEMANA, condicion, [asignadoDe('sueldo_ordinario')])],
      novedades: [comisionDe('2026-03-07', '600.00')],
    });
    const entrada = { ...base, configuracion: { ...base.configuracion, septimoDiasDeLaSemana: 5 as const } };

    expect(montoDe(reciboDe(entrada), 'SEPTIMO_COMIS')).toBe(10_000);
  });
});

describe('sin comisiones no cambia ninguna planilla', () => {
  const sinLosNuevos = CATALOGO.filter(({ claveDeSistema }) => !CLAVES_DE_COMISION.has(claveDeSistema ?? ''));

  it.each([
    ['de sueldo', entradaDeEjemplo()],
    ['de jornal', entradaDeJornalero({ novedades: diasDeJornal(5) })],
  ])('el recibo %s sale igual sin los conceptos de comisión', (_nombre, entrada) => {
    const recibo = reciboDe(entrada);

    expect(recibo).toEqual(reciboDe({ ...entrada, conceptos: sinLosNuevos }));
    expect(codigosDeAviso(recibo).filter((codigo) => codigo.startsWith('comision'))).toEqual([]);
  });
});

describe('al ajustar la comisión', () => {
  it('la sexta parte y el complemento la siguen', () => {
    const entrada = entradaDeSoloComision({ periodo: JULIO, novedades: [comisionDe('2027-07-31', '3000.00')] });
    const lineas = reciboDe(entrada).lineas.map((linea) =>
      linea.codigo === 'COMISION' ? { ...linea, monto: 600_000, origen: 'ajuste_manual' as const } : linea,
    );
    const nuevas = recalcularDependientes(entrada, lineas).lineas;

    expect(nuevas.find(({ codigo }) => codigo === 'SEPTIMO_COMIS')?.monto).toBe(100_000);
    expect(nuevas.some(({ codigo }) => codigo === 'COMPL_COMISION')).toBe(false);
  });
});
