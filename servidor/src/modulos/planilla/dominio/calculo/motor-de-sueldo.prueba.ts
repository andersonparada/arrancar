import { describe, expect, it } from 'vitest';
import { EspecieNoAdmitida } from '../errores-de-trabajador.js';
import { analizarFormula } from '../formula/analizador.js';
import { NATURALEZAS } from '../naturalezas.js';
import {
  CATALOGO,
  CONDICION_DE_SUELDO,
  asignadoDe,
  codigosDeAviso,
  conceptoDe,
  entradaDeEjemplo,
  montoDe,
  novedadDe,
  reciboDe,
  tramoDe,
} from './entrada-de-ejemplo.soporte.js';
import type { ConceptoDeCalculo } from './entrada.js';
import { ConceptoDeSistemaFaltante } from './errores-de-calculo.js';
import { calcularRecibo } from './motor.js';

const MARZO = { desde: '2026-03-01', hasta: '2026-03-31' };
const QUINCENA = { desde: '2026-03-01', hasta: '2026-03-15' };

const conSueldoY = (periodo: { desde: string; hasta: string }, ...asignados: Parameters<typeof tramoDe>[2]) =>
  tramoDe(periodo, CONDICION_DE_SUELDO, [asignadoDe('sueldo_ordinario'), ...asignados]);

const asignar = (concepto: ConceptoDeCalculo, valor: string | null) => ({
  concepto,
  valor,
  cantidad: null,
  consentimientoEn: null,
});

const ausencia = (fecha: string, motivo: 'injustificada' | 'permiso_con_goce' | 'suspension_igss', cantidad = '1.00') =>
  novedadDe({ fecha, clase: 'ausencia', motivoDeAusencia: motivo, conceptoId: null, cantidad });

describe('motor: sueldo mensual con bonificación (caso de referencia)', () => {
  const recibo = reciboDe(entradaDeEjemplo());

  it('paga el mes completo y la bonificación de Q250', () => {
    expect(recibo.diasPagados).toBe('30.00');
    expect(montoDe(recibo, 'SUELDO')).toBe(400_000);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(25_000);
    expect(recibo.devengado).toBe(425_000);
  });

  it('retiene la cuota laboral solo sobre la base de seguridad social (sin la bonificación)', () => {
    expect(recibo.bases).toEqual({
      seguridadSocial: 400_000,
      isr: 405_680,
      ordinaria: 400_000,
      indemnizacion: 400_000,
      vacaciones: 400_000,
    });
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(19_320);
    expect(recibo.neto).toBe(405_680);
  });

  it('suma los aportes del patrono y las provisiones de todos', () => {
    expect(recibo.aportes).toBe(42_680 + 4_000 + 4_000);
    expect(montoDe(recibo, 'PROV_AGUINALDO')).toBe(33_333);
    expect(montoDe(recibo, 'PROV_BONO_14')).toBe(33_333);
    expect(montoDe(recibo, 'PROV_VACACIONES')).toBe(16_667);
    expect(montoDe(recibo, 'PROV_INDEMNIZ')).toBe(33_320);
    expect(recibo.provisiones).toBe(116_653);
  });

  it('la línea guarda la foto de las afectaciones del concepto', () => {
    const bonificacion = recibo.lineas.find((linea) => linea.codigo === 'BONIF_INCENTIVO');

    expect(bonificacion?.afectaciones.afectaSeguridadSocial).toBe(false);
    expect(bonificacion?.origen).toBe('sistema');
  });
});

describe('motor: días y tramos', () => {
  it('una quincena paga la mitad del salario del mes y la mitad de la bonificación', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({ periodo: QUINCENA, periodicidad: 'quincenal', tramos: [conSueldoY(QUINCENA)] }),
    );

    expect(montoDe(recibo, 'SUELDO')).toBe(200_000);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(12_500);
  });

  it('quien entra el día 11 cobra 20 de los 30 días del mes comercial', () => {
    const recibo = reciboDe(entradaDeEjemplo({ tramos: [conSueldoY({ desde: '2026-03-11', hasta: '2026-03-31' })] }));

    expect(recibo.diasPagados).toBe('20.00');
    expect(montoDe(recibo, 'SUELDO')).toBe(266_667);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(16_667);
  });

  it('las ausencias injustificadas bajan los días pagados y la bonificación', () => {
    const recibo = reciboDe(entradaDeEjemplo({ novedades: [ausencia('2026-03-10', 'injustificada', '2.00')] }));

    expect(recibo.diasPagados).toBe('28.00');
    expect(montoDe(recibo, 'SUELDO')).toBe(373_333);
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(23_333);
  });

  it('el permiso con goce no baja los días', () => {
    const recibo = reciboDe(entradaDeEjemplo({ novedades: [ausencia('2026-03-10', 'permiso_con_goce')] }));

    expect(recibo.diasPagados).toBe('30.00');
    expect(montoDe(recibo, 'SUELDO')).toBe(400_000);
  });

  it('el cambio de condición a mitad de quincena se calcula por tramos y se suma', () => {
    const primero = tramoDe(
      { desde: '2026-03-01', hasta: '2026-03-07' },
      { ...CONDICION_DE_SUELDO, salarioBase: 300_000 },
      [asignadoDe('sueldo_ordinario')],
    );
    const segundo = tramoDe(
      { desde: '2026-03-08', hasta: '2026-03-15' },
      { ...CONDICION_DE_SUELDO, salarioBase: 450_000 },
      [asignadoDe('sueldo_ordinario')],
    );
    const recibo = reciboDe(
      entradaDeEjemplo({ periodo: QUINCENA, periodicidad: 'quincenal', tramos: [primero, segundo] }),
    );

    expect(montoDe(recibo, 'SUELDO')).toBe(70_000 + 120_000);
    expect(recibo.diasPagados).toBe('15.00');
    expect(montoDe(recibo, 'BONIF_INCENTIVO')).toBe(12_500);
  });

  it('la suspensión del IGSS no baja el día en que empieza (Acuerdo 410) pero sí los siguientes', () => {
    const novedades = ['2026-03-10', '2026-03-11', '2026-03-12'].map((fecha) => ausencia(fecha, 'suspension_igss'));
    const recibo = reciboDe(entradaDeEjemplo({ novedades }));

    expect(recibo.diasPagados).toBe('28.00');
  });
});

describe('motor: IGSS según la inscripción de la empresa (D22-19) y C16', () => {
  it('con la empresa no inscrita no retiene ni cotiza, aunque la persona tenga número de afiliación', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({ empresa: { estadoDeInscripcion: 'no_inscrita', aplicaIrtra: true, aplicaIntecap: true } }),
    );

    expect(recibo.cotizaIgss).toBe(false);
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(0);
    expect(recibo.aportes).toBe(0);
    expect(recibo.neto).toBe(425_000);
    expect(codigosDeAviso(recibo)).toContain('empresa_no_inscrita_en_igss');
    expect(recibo.provisiones).toBe(116_653);
  });

  it('con la inscripción en trámite sí cotiza, con aviso', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({ empresa: { estadoDeInscripcion: 'en_tramite', aplicaIrtra: true, aplicaIntecap: true } }),
    );

    expect(recibo.cotizaIgss).toBe(true);
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(19_320);
    expect(codigosDeAviso(recibo)).toContain('inscripcion_en_tramite');
  });

  it('un trabajador sin afiliar no cotiza, con aviso; INTECAP solo si la empresa lo paga', () => {
    const base = entradaDeEjemplo();
    const trabajador = { ...base.trabajador, afiliadoIgss: false, numeroDeAfiliacion: null };
    const sinIgss = reciboDe({ ...base, trabajador });
    const sinIntecap = reciboDe({
      ...base,
      empresa: { estadoDeInscripcion: 'inscrita', aplicaIrtra: true, aplicaIntecap: false },
    });

    expect(sinIgss.afiliadoIgss).toBe(false);
    expect(montoDe(sinIgss, 'IGSS_LABORAL')).toBe(0);
    expect(codigosDeAviso(sinIgss)).toContain('sin_igss');
    expect(montoDe(sinIntecap, 'INTECAP')).toBe(0);
    expect(montoDe(sinIntecap, 'IRTRA')).toBe(4_000);
  });

  it('sin IRTRA no hay su línea y lo demás queda igual; tampoco entra en las cuotas omitidas', () => {
    const base = entradaDeEjemplo();
    const sinIrtra = { estadoDeInscripcion: 'inscrita', aplicaIrtra: false, aplicaIntecap: true } as const;
    const recibo = reciboDe({ ...base, empresa: sinIrtra });
    const omitidas = reciboDe({
      ...base,
      empresa: { ...sinIrtra, estadoDeInscripcion: 'no_inscrita' },
      configuracion: { ...base.configuracion, cuotasOmitidas: 'provisionar' },
    });

    expect(recibo.lineas.map(({ codigo }) => codigo)).not.toContain('IRTRA');
    expect(montoDe(recibo, 'INTECAP')).toBe(4_000);
    expect(montoDe(recibo, 'IGSS_PATRONAL')).toBe(montoDe(reciboDe(base), 'IGSS_PATRONAL'));
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(19_320);
    expect(recibo.neto).toBe(reciboDe(base).neto);
    expect(recibo.aportes).toBe(reciboDe(base).aportes - 4_000);
    expect(montoDe(omitidas, 'PROV_CUOTAS_OM')).toBe(66_000);
  });

  it('si la empresa elige provisionar, lo no cotizado se acumula: patronal, laboral, IRTRA e INTECAP (C16)', () => {
    const base = entradaDeEjemplo();
    const recibo = reciboDe({
      ...base,
      empresa: { estadoDeInscripcion: 'no_inscrita', aplicaIrtra: true, aplicaIntecap: true },
      configuracion: { ...base.configuracion, cuotasOmitidas: 'provisionar' },
    });

    expect(montoDe(recibo, 'PROV_CUOTAS_OM')).toBe(70_000);
    expect(recibo.provisiones).toBe(116_653 + 70_000);
  });

  it('con la empresa inscrita no hay provisión de cuotas omitidas', () => {
    const base = entradaDeEjemplo();
    const recibo = reciboDe({ ...base, configuracion: { ...base.configuracion, cuotasOmitidas: 'provisionar' } });

    expect(montoDe(recibo, 'PROV_CUOTAS_OM')).toBe(0);
  });
});

describe('motor: porcentajes, fórmulas y descuentos', () => {
  const cuotaSindical: ConceptoDeCalculo = {
    ...conceptoDe('cuota_sindical'),
    id: 'cs',
    codigo: 'CS',
    claveDeSistema: null,
    formaDeCalculo: 'porcentaje',
    baseDePorcentaje: 'seguridad_social',
    afectaciones: NATURALEZAS.cuota_sindical.afectaciones,
  };
  const bonoConFormula: ConceptoDeCalculo = {
    ...conceptoDe('comision'),
    id: 'f1',
    codigo: 'BONO_F',
    claveDeSistema: null,
    naturaleza: 'bonificacion_voluntaria',
    afectaciones: NATURALEZAS.bonificacion_voluntaria.afectaciones,
    formaDeCalculo: 'formula',
    formula: analizarFormula('min(SUELDO * 0.10, 500)'),
  };

  it('un descuento porcentual de la base de seguridad social', () => {
    const tramo = conSueldoY(MARZO, asignar(cuotaSindical, '2.0000'));
    const recibo = reciboDe(entradaDeEjemplo({ tramos: [tramo], conceptos: [...CATALOGO, cuotaSindical] }));

    expect(montoDe(recibo, 'CS')).toBe(8_000);
    expect(recibo.descuentos).toBe(19_320 + 8_000);
  });

  it('una fórmula usa el monto de otro concepto por su código y entra en las bases', () => {
    const tramo = conSueldoY(MARZO, asignar(bonoConFormula, null));
    const recibo = reciboDe(entradaDeEjemplo({ tramos: [tramo], conceptos: [...CATALOGO, bonoConFormula] }));

    expect(montoDe(recibo, 'BONO_F')).toBe(40_000);
    expect(recibo.bases.seguridadSocial).toBe(440_000);
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(21_252);
  });

  it('el neto nunca es negativo: lo que no cupo queda pendiente en la línea', () => {
    const anticipo = { ...conceptoDe('anticipo'), id: 'ant', codigo: 'ANT' };
    const tramo = conSueldoY(MARZO, asignar(anticipo, '5000.00'));
    const recibo = reciboDe(entradaDeEjemplo({ tramos: [tramo], conceptos: [...CATALOGO, anticipo] }));
    const linea = recibo.lineas.find((l) => l.codigo === 'ANT');

    expect(recibo.neto).toBe(0);
    expect(montoDe(recibo, 'IGSS_LABORAL')).toBe(19_320);
    expect(linea?.monto).toBe(405_680);
    expect(linea?.pendienteNoDescontado).toBe(94_320);
  });
});

describe('motor: errores', () => {
  it('sin un concepto de sistema que hace falta, falla en vez de inventar', () => {
    const sinBonificacion = CATALOGO.filter((concepto) => concepto.claveDeSistema !== 'bonificacion_incentivo');

    expect(() => calcularRecibo(entradaDeEjemplo({ conceptos: sinBonificacion }))).toThrow(ConceptoDeSistemaFaltante);
  });

  it('la especie de alimentos exige el consentimiento y la actividad agrícola (C1)', () => {
    const especie = asignadoDe(
      'especie_alimentos_campo',
      { valor: '200.00', consentimientoEn: '2026-01-01' },
      { proporcional: false },
    );
    const entrada = entradaDeEjemplo({ tramos: [conSueldoY(MARZO, especie)] });

    expect(() => calcularRecibo(entrada)).toThrow(EspecieNoAdmitida);
  });
});
