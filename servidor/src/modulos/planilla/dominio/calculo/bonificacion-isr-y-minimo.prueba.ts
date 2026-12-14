import { describe, expect, it } from 'vitest';
import {
  CONDICION_DE_JORNAL,
  CONDICION_DE_SUELDO,
  SEMANA,
  asignadoDe,
  codigosDeAviso,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };

describe('bonificación incentivo: tope del mes y jornada parcial', () => {
  const parcial = { ...CONDICION_DE_SUELDO, jornada: 'parcial' as const, horasSemanales: '22.0' };
  const conParcial = (configuracion: 'completa' | 'proporcional') => {
    const base = entradaDeEjemplo({ tramos: [tramoDe(MARZO, parcial, [asignadoDe('sueldo_ordinario')])] });
    return reciboDe({ ...base, configuracion: { ...base.configuracion, bonificacionJornadaParcial: configuracion } });
  };

  it('con jornada parcial paga completa por omisión (P-20)', () => {
    expect(montoDe(conParcial('completa'), 'BONIF_INCENTIVO')).toBe(25_000);
  });

  it('con jornada parcial proporcional paga según las horas contra las 44 de la jornada diurna', () => {
    expect(montoDe(conParcial('proporcional'), 'BONIF_INCENTIVO')).toBe(12_500);
  });

  it('nunca paga más de lo que falta del mes sumando las otras planillas', () => {
    const resto = reciboDe(entradaDeEjemplo({ aplicadoEnElMes: new Map([['bonificacion_incentivo', 20_000]]) }));
    const completa = reciboDe(entradaDeEjemplo({ aplicadoEnElMes: new Map([['bonificacion_incentivo', 25_000]]) }));

    expect(montoDe(resto, 'BONIF_INCENTIVO')).toBe(5_000);
    expect(montoDe(completa, 'BONIF_INCENTIVO')).toBe(0);
  });

  it('con los días reales del mes, 31 días pagan Q250 y no más', () => {
    const base = entradaDeEjemplo();
    const recibo = reciboDe({ ...base, configuracion: { ...base.configuracion, diasPorMes: null } });

    expect(recibo.diasPagados).toBe('31.00');
    expect(montoDe(recibo, 'SUELDO')).toBe(400_000);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(25_000);
  });
});

describe('ISR en fase 1: monto mensual con tope por mes calendario (C10)', () => {
  const sueldoSemanal = { ...CONDICION_DE_SUELDO, salarioBase: 100_000, unidadDelSalario: 'semana' as const };
  const isr = asignadoDe('isr', { valor: '400.00' });
  const semanal = (aplicado: number) =>
    entradaDeEjemplo({
      periodo: SEMANA,
      periodicidad: 'semanal',
      tramos: [tramoDe(SEMANA, sueldoSemanal, [asignadoDe('sueldo_ordinario'), isr])],
      aplicadoEnElMes: new Map([['isr', aplicado]]),
    });

  it('un mes completo retiene el monto; una quincena, la mitad', () => {
    const quincena = { desde: '2026-03-01', hasta: '2026-03-15' };
    const mensual = reciboDe(
      entradaDeEjemplo({ tramos: [tramoDe(MARZO, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario'), isr])] }),
    );
    const mitad = reciboDe(
      entradaDeEjemplo({
        periodo: quincena,
        periodicidad: 'quincenal',
        tramos: [tramoDe(quincena, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario'), isr])],
      }),
    );

    expect(montoDe(mensual, 'ISR')).toBe(40_000);
    expect(montoDe(mitad, 'ISR')).toBe(20_000);
  });

  it('cada planilla semanal retiene lo que corresponde a sus 7 días de los 31 reales del mes', () => {
    expect(montoDe(reciboDe(semanal(0)), 'ISR')).toBe(9_032);
    expect(montoDe(reciboDe(semanal(18_064)), 'ISR')).toBe(9_032);
  });

  it('en la quinta semana no retiene más de lo que falta del mes', () => {
    expect(montoDe(reciboDe(semanal(35_000)), 'ISR')).toBe(5_000);
    expect(montoDe(reciboDe(semanal(40_000)), 'ISR')).toBe(0);
  });

  it('el ISR no entra en las bases y se descuenta después de la cuota del IGSS', () => {
    const recibo = reciboDe(semanal(0));

    expect(recibo.bases.seguridadSocial).toBe(100_000);
    expect(recibo.descuentos).toBe(4_830 + 9_032);
  });
});

describe('salario mínimo (D8, §3.11)', () => {
  const jornalero = (cambios: Parameters<typeof entradaDeJornalero>[0] = {}) =>
    entradaDeJornalero({ novedades: diasDeJornal(6), ...cambios });

  it('avisa si el jornal por día queda bajo el mínimo, sin bloquear', () => {
    const bajo = reciboDe(jornalero({ minimoDiario: 13_158 }));
    const justo = reciboDe(jornalero({ minimoDiario: 10_590 }));

    expect(codigosDeAviso(bajo)).toContain('salario_bajo_el_minimo');
    expect(codigosDeAviso(justo)).not.toContain('salario_bajo_el_minimo');
  });

  it('sin mínimo cargado no se revisa', () => {
    expect(codigosDeAviso(reciboDe(jornalero()))).not.toContain('salario_bajo_el_minimo');
  });

  it('una localidad sin departamento avisa y no se adivina el mínimo', () => {
    const recibo = reciboDe(jornalero({ minimoDiario: 13_158, localidadSinDepartamento: true }));

    expect(codigosDeAviso(recibo)).toContain('localidad_sin_departamento');
    expect(codigosDeAviso(recibo)).not.toContain('salario_bajo_el_minimo');
  });

  it('el destajista se compara por su devengado ordinario entre los días laborados', () => {
    const condicion = {
      ...CONDICION_DE_JORNAL,
      tipoDePago: 'destajo' as const,
      salarioBase: null,
      unidadDelSalario: null,
    };
    const tramo = tramoDe(SEMANA, condicion, [asignadoDe('destajo', { valor: '10.00' })]);
    const unidades = (cantidad: string, i: number) =>
      novedadDe({ fecha: `2026-03-0${2 + i}`, clase: 'unidades', conceptoId: 'destajo', cantidad });
    const poco = reciboDe(
      entradaDeJornalero({ tramos: [tramo], minimoDiario: 12_464, novedades: ['5', '5', '5', '5', '5'].map(unidades) }),
    );
    const mucho = reciboDe(
      entradaDeJornalero({
        tramos: [tramo],
        minimoDiario: 12_464,
        novedades: ['13', '13', '13', '13', '13'].map(unidades),
      }),
    );

    expect(codigosDeAviso(poco)).toContain('salario_bajo_el_minimo');
    expect(codigosDeAviso(mucho)).not.toContain('salario_bajo_el_minimo');
  });

  it('la especie de alimentos cuenta hasta el 30 % del salario y solo con actividad agrícola (C1)', () => {
    const agricola = { ...CONDICION_DE_JORNAL, actividad: 'agricola' as const, salarioBase: 10_000 };
    const especie = asignadoDe(
      'especie_alimentos_campo',
      { valor: '200.00', consentimientoEn: '2026-01-01' },
      { proporcional: false },
    );
    const conEspecie = reciboDe(
      jornalero({ minimoDiario: 12_464, tramos: [tramoDe(SEMANA, agricola, [asignadoDe('jornal'), especie])] }),
    );
    const sinEspecie = reciboDe(
      jornalero({ minimoDiario: 12_464, tramos: [tramoDe(SEMANA, agricola, [asignadoDe('jornal')])] }),
    );

    // Q600 de jornal + Q180 de especie (30 %) = Q780 ÷ 6 días = Q130 ≥ Q124.64.
    expect(codigosDeAviso(conEspecie)).not.toContain('salario_bajo_el_minimo');
    expect(codigosDeAviso(sinEspecie)).toContain('salario_bajo_el_minimo');
    expect(montoDe(conEspecie, 'ESPECIE_ALIM')).toBe(20_000);
  });

  it('la ventaja económica nunca paga el mínimo', () => {
    const ventaja = asignadoDe('ventaja_economica', { valor: '200.00' }, { proporcional: false });
    const recibo = reciboDe(
      jornalero({
        minimoDiario: 12_464,
        tramos: [tramoDe(SEMANA, { ...CONDICION_DE_JORNAL, salarioBase: 10_000 }, [asignadoDe('jornal'), ventaja])],
      }),
    );

    expect(codigosDeAviso(recibo)).toContain('salario_bajo_el_minimo');
  });
});

describe('días pagados sin DPI (P-15)', () => {
  const quincena = { desde: '2026-03-01', hasta: '2026-03-15' };
  const sinDpi = (previos: string) => {
    const base = entradaDeEjemplo({
      periodo: quincena,
      periodicidad: 'quincenal',
      tramos: [tramoDe(quincena, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario')])],
    });
    return reciboDe({
      ...base,
      trabajador: { ...base.trabajador, sinDocumento: true, diasSinDocumentoPrevios: previos },
    });
  };

  it('marca el recibo sin documento y avisa al pasar el plazo del año', () => {
    expect(sinDpi('5').sinDocumento).toBe(true);
    expect(codigosDeAviso(sinDpi('5'))).not.toContain('dias_sin_dpi_excedidos');
    expect(codigosDeAviso(sinDpi('25'))).toContain('dias_sin_dpi_excedidos');
  });

  it('quien tiene DPI nunca da el aviso', () => {
    const recibo = reciboDe(entradaDeEjemplo());

    expect(recibo.sinDocumento).toBe(false);
    expect(codigosDeAviso(recibo)).not.toContain('dias_sin_dpi_excedidos');
  });
});
