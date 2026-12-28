import { describe, expect, it } from 'vitest';
import { exigirGoceRegistrable, type DatosParaRegistrarElGoce } from './reglas-del-goce.js';

const datos = (cambios: Partial<DatosParaRegistrarElGoce> = {}): DatosParaRegistrarElGoce => ({
  pago: 'con_su_sueldo',
  ordinarias: [],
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
    ['goce_en_ordinaria_calculada', { pago: 'planilla' as const, ordinarias: [{ numero: 3, estado: 'calculada' }] }],
    ['goce_en_sueldo_pagado', { pago: 'planilla' as const, ordinarias: [{ numero: 3, estado: 'aprobada' }] }],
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
    const ordinarias = [{ numero: 3, estado: 'aprobada' }];
    expect(codigoDe({ pago: 'planilla', tipoDePago: 'jornal', ordinarias })).toBeNull();
  });

  it('la segunda parte y una tercera admitida pasan con motivo', () => {
    expect(codigoDe({ parte: 2, observaciones: 'Pidió partirlas' })).toBeNull();
    expect(codigoDe({ parte: 3, observaciones: 'Pidió partirlas' })).toBeNull();
  });
});
