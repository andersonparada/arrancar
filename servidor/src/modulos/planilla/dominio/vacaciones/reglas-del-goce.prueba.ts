import { describe, expect, it } from 'vitest';
import { exigirGoceRegistrable, type DatosParaRegistrarElGoce } from './reglas-del-goce.js';

const datos = (cambios: Partial<DatosParaRegistrarElGoce> = {}): DatosParaRegistrarElGoce => ({
  pago: 'con_su_sueldo',
  ordinarias: [],
  asuetos: [],
  cruces: [],
  finiquitado: false,
  tipoDePago: 'sueldo',
  recibos: [{ desde: '2027-03-01', hasta: '2027-03-07', baseOrdinaria: 1, baseVacaciones: 1 }],
  fechas: ['2027-03-01', '2027-03-02'],
  parte: 1,
  gocePartido: 'pedir_motivo',
  observaciones: null,
  sabadoNoSeTrabaja: false,
  ...cambios,
});

const planilla = (cambios: Partial<DatosParaRegistrarElGoce['ordinarias'][number]> = {}) => ({
  numero: 3,
  estado: 'aprobada',
  cubre: true,
  descansos: [],
  semanasDeAsueto: [],
  sueldoFijo: false,
  ...cambios,
});

const codigoDe = (cambios: Partial<DatosParaRegistrarElGoce>) => {
  try {
    exigirGoceRegistrable(datos(cambios));
    return null;
  } catch (error) {
    return (error as { codigo: string }).codigo;
  }
};

describe('reglas para registrar un goce', () => {
  it('admite el que no tiene nada en contra', () => {
    expect(codigoDe({})).toBeNull();
  });

  it.each([
    ['goce_tras_finiquito', { finiquitado: true }],
    ['goce_invalido', { pago: 'ya_pagado' as const }],
    ['goce_en_ordinaria_calculada', { pago: 'planilla' as const, ordinarias: [planilla({ estado: 'calculada' })] }],
    ['goce_en_sueldo_pagado', { pago: 'planilla' as const, ordinarias: [planilla()] }],
    ['goce_se_cruza', { cruces: [{ fecha: '2027-03-02', tipo: 'trabajo' }] }],
    ['goce_sin_sueldo_pagado', { tipoDePago: 'jornal' }],
    ['goce_sin_sueldo_pagado', { fechas: ['2027-03-07', '2027-03-08'] }],
    ['goce_partido', { parte: 2 }],
    ['goce_partido', { parte: 3, gocePartido: 'impedir_tercera' as const, observaciones: 'Pidió partirlas' }],
    ['goce_invalido', { sabadoNoSeTrabaja: true }],
  ])('%s', (codigo, cambios) => {
    expect(codigoDe(cambios)).toBe(codigo);
  });

  it('el que se paga aparte pasa; a jornal, aun con la ordinaria aprobada, también', () => {
    expect(codigoDe({ pago: 'planilla' })).toBeNull();
    expect(codigoDe({ pago: 'ya_pagado', observaciones: 'Se le pagó en efectivo el 26 de febrero' })).toBeNull();
    expect(codigoDe({ pago: 'planilla', tipoDePago: 'jornal', ordinarias: [planilla()] })).toBeNull();
  });

  it.each([
    ['un séptimo cuyo descanso cae en el goce', 'jornal', { cubre: false, descansos: ['2027-03-02'] }],
    ['un asueto de los días del goce', 'destajo', { semanasDeAsueto: ['2027-03-01'] }],
    ['el sueldo fijo del mixto', 'mixto', { sueldoFijo: true }],
    ['un sueldo fijo de quien cobra jornal', 'jornal', { sueldoFijo: true }],
  ])('si la planilla aprobada ya pagó %s, no se registra', (_, tipoDePago, cambios) => {
    const datosDelGoce = { pago: 'planilla' as const, tipoDePago, asuetos: ['2027-03-02'] };

    expect(codigoDe({ ...datosDelGoce, ordinarias: [planilla(cambios)] })).toBe('goce_en_dias_pagados');
  });

  it('el asueto de otra semana no estorba', () => {
    const ordinarias = [planilla({ semanasDeAsueto: ['2027-02-22'] })];

    expect(codigoDe({ pago: 'planilla', tipoDePago: 'jornal', asuetos: ['2027-03-02'], ordinarias })).toBeNull();
  });

  it('la segunda parte y una tercera admitida pasan con motivo', () => {
    expect(codigoDe({ parte: 2, observaciones: 'Pidió partirlas' })).toBeNull();
    expect(codigoDe({ parte: 3, observaciones: 'Pidió partirlas' })).toBeNull();
  });
});
