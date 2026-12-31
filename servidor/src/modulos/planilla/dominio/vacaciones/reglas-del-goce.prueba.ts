import { describe, expect, it } from 'vitest';
import { exigirGoceRegistrable, type DatosParaRegistrarElGoce } from './reglas-del-goce.js';

const datos = (cambios: Partial<DatosParaRegistrarElGoce> = {}): DatosParaRegistrarElGoce => ({
  pago: 'con_su_sueldo',
  ordinarias: [],
  salarios: [],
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
  salarios: [],
  ...cambios,
});

/** Un salario ordinario que la condición paga por semana (ancla en lunes). */
const salario = (cambios: Partial<DatosParaRegistrarElGoce['salarios'][number]> = {}) => ({
  concepto: 'Salario',
  formaDeCalculo: 'monto_fijo' as const,
  proporcional: false,
  conCantidad: false,
  periodicidad: 'semanal' as const,
  fechaAncla: '2027-03-01',
  desde: '2027-01-01',
  hasta: null,
  ...cambios,
});

const porDia = { formaDeCalculo: 'por_dia' as const, proporcional: true, conCantidad: true };

const codigoDe = (cambios: Partial<DatosParaRegistrarElGoce>) => {
  try {
    exigirGoceRegistrable(datos(cambios));
    return null;
  } catch (error) {
    return (error as { codigo: string }).codigo;
  }
};

describe('lo que piden las comisiones (DET-5B)', () => {
  it('con solo su sueldo faltaría el complemento', () => {
    const recibos = [{ desde: '2027-03-01', hasta: '2027-03-31', baseOrdinaria: 1, baseVacaciones: 1 }];
    const conSueldo = { pago: 'con_su_sueldo' as const, recibos, fechas: ['2027-03-02'] };

    expect(codigoDe(conSueldo)).toBeNull();
    expect(codigoDe({ ...conSueldo, complementoDeComision: true })).toBe('goce_sin_complemento_de_comision');
  });

  it('a solo comisión sin historia no se le paga sin un promedio declarado', () => {
    const datosDelGoce = { pago: 'planilla' as const, tipoDePago: 'comision', sinPromedioDeComision: true };

    expect(codigoDe(datosDelGoce)).toBe('goce_sin_promedio_de_comision');
  });
});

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
    ['el sueldo fijo del mixto', 'mixto', { salarios: [salario()] }],
    ['un monto por mes de quien cobra jornal', 'jornal', { salarios: [salario({ formaDeCalculo: 'monto_mensual' })] }],
    ['una cantidad fija', 'jornal', { salarios: [porDia] }],
  ])('si la planilla aprobada ya pagó %s, no se registra', (_, tipoDePago, cambios) => {
    const datosDelGoce = { pago: 'planilla' as const, tipoDePago, asuetos: ['2027-03-02'] };

    expect(codigoDe({ ...datosDelGoce, ordinarias: [planilla(cambios)] })).toBe('goce_en_dias_pagados');
  });

  it.each([
    ['una cantidad fija', [salario(porDia)]],
    ['un porcentaje', [salario({ formaDeCalculo: 'porcentaje' })]],
    ['una fórmula', [salario({ formaDeCalculo: 'formula' })]],
  ])('un salario con %s no se rebaja: el goce aparte no se registra', (_, salarios) => {
    expect(codigoDe({ pago: 'planilla', salarios })).toBe('goce_no_se_rebaja');
    expect(codigoDe({ pago: 'ya_pagado', observaciones: 'En efectivo', salarios })).toBe('goce_no_se_rebaja');
    expect(codigoDe({ salarios })).toBeNull();
  });

  it('un monto por mes no se rebaja si el goce toca una semana partida entre dos meses', () => {
    const porMes = [salario({ formaDeCalculo: 'monto_mensual' })];
    const goce = (fechas: string[]) => ({ pago: 'planilla' as const, salarios: porMes, fechas });

    expect(codigoDe(goce(['2027-03-28', '2027-03-29']))).toBe('goce_no_se_rebaja');
    expect(codigoDe(goce(['2027-04-04']))).toBe('goce_no_se_rebaja');
    expect(codigoDe(goce(['2027-03-22', '2027-03-28']))).toBeNull();
    expect(codigoDe(goce(['2027-04-05']))).toBeNull();
  });

  it('por quincena o mes un monto por mes nunca queda partido, ni la condición que no rige esos días estorba', () => {
    const porMes = salario({ formaDeCalculo: 'monto_mensual', periodicidad: 'quincenal' });
    const anterior = salario({ ...porDia, hasta: '2027-02-28' });
    const fechas = ['2027-03-31', '2027-04-01'];

    expect(codigoDe({ pago: 'planilla', salarios: [porMes, anterior], fechas })).toBeNull();
  });

  it.each(['aprobada', 'pagada'])(
    'a solo comisión, la ordinaria %s que cubre los días ya los pagó: no se registra',
    (estado) => {
      const datosDelGoce = { tipoDePago: 'comision', ordinarias: [planilla({ estado })] };

      expect(codigoDe({ pago: 'planilla', ...datosDelGoce })).toBe('goce_en_dias_pagados');
      expect(codigoDe({ pago: 'ya_pagado', observaciones: 'En efectivo', ...datosDelGoce })).toBe(
        'goce_en_dias_pagados',
      );
    },
  );

  it('a solo comisión, sin una ordinaria que cubra los días, el goce pasa', () => {
    const ordinarias = [planilla({ cubre: false })];

    expect(codigoDe({ pago: 'planilla', tipoDePago: 'comision', ordinarias })).toBeNull();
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
