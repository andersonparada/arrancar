import { describe, expect, it } from 'vitest';
import type { Concepto } from '../../servicios/conceptos.api';
import {
  camposQueAplican,
  datosDeConcepto,
  edicionDe,
  edicionNueva,
  AYUDAS_DE_BASE,
  conceptosQueCalculan,
} from './edicion-de-concepto';
import { nombreDeNaturaleza, opcionesDeNaturaleza, tipoDeNaturaleza } from './naturalezas';

const concepto: Concepto = {
  id: 'c-1',
  codigo: 'BONO',
  nombre: 'Bono de asistencia',
  nombreEnRecibo: null,
  tipo: 'ingreso',
  naturaleza: 'bonificacion_voluntaria',
  formaDeCalculo: 'monto_fijo',
  referenciaDeProductividad: null,
  valor: '150.0000',
  proporcional: true,
  baseDePorcentaje: null,
  conceptosBaseIds: [],
  unidad: null,
  formulaTexto: null,
  ordenEnRecibo: 20,
  imprimir: true,
  activo: true,
  claveDeSistema: null,
  usaAfiliacion: false,
  afectacionesAjustadas: false,
  motivoDeAjuste: null,
  advertencias: [],
  afectaSeguridadSocial: true,
  afectaIsr: true,
  afectaIndemnizacion: true,
  afectaAguinaldoBono14: true,
  afectaVacaciones: true,
  cuentaParaMinimo: false,
  afectaBaseEmbargable: true,
};

describe('edición de conceptos', () => {
  it('lo que se abre para editar se manda igual si no se cambia nada', () => {
    expect(datosDeConcepto(edicionDe(concepto))).toEqual({
      codigo: 'BONO',
      nombre: 'Bono de asistencia',
      nombreEnRecibo: null,
      tipo: 'ingreso',
      naturaleza: 'bonificacion_voluntaria',
      formaDeCalculo: 'monto_fijo',
      referenciaDeProductividad: null,
      valor: '150.0000',
      proporcional: true,
      baseDePorcentaje: null,
      conceptosBaseIds: [],
      unidad: null,
      formulaTexto: null,
      ordenEnRecibo: 20,
      imprimir: true,
      activo: true,
    });
  });

  it('un concepto nuevo propone el orden que sigue y ninguna naturaleza', () => {
    expect(edicionNueva(30)).toMatchObject({ id: null, naturaleza: null, ordenEnRecibo: '30', activo: true });
  });

  it('el código se manda en mayúsculas y el tipo es el de la naturaleza elegida', () => {
    const edicion = { ...edicionDe(concepto), codigo: ' bono2 ', naturaleza: 'anticipo', tipo: 'ingreso' as const };
    expect(datosDeConcepto(edicion)).toMatchObject({ codigo: 'BONO2', tipo: 'descuento' });
  });

  it('lo que no aplica a la forma de calcular se manda vacío', () => {
    const edicion = { ...edicionDe(concepto), formaDeCalculo: 'formula' as const, formulaTexto: 'salario_base * 0.1' };
    expect(datosDeConcepto(edicion)).toMatchObject({
      valor: null,
      unidad: null,
      baseDePorcentaje: null,
      conceptosBaseIds: [],
      formulaTexto: 'salario_base * 0.1',
    });
  });

  it('un porcentaje sobre conceptos manda la lista de la base', () => {
    const edicion = {
      ...edicionDe(concepto),
      formaDeCalculo: 'porcentaje' as const,
      baseDePorcentaje: 'conceptos' as const,
      conceptosBaseIds: ['a', 'b'],
      valor: '3.5',
    };
    expect(datosDeConcepto(edicion)).toMatchObject({ valor: '3.5', conceptosBaseIds: ['a', 'b'] });
  });

  it('un concepto de sistema conserva lo que tenía', () => {
    const deSistema = { ...concepto, formaDeCalculo: 'sistema' as const, valor: '250.0000', claveDeSistema: 'x' };
    expect(datosDeConcepto(edicionDe(deSistema))).toMatchObject({ valor: '250.0000', formaDeCalculo: 'sistema' });
  });

  it('un concepto de ley de otra forma de calcular también conserva lo protegido', () => {
    const isr = {
      ...concepto,
      claveDeSistema: 'isr',
      naturaleza: 'isr',
      tipo: 'descuento' as const,
      formaDeCalculo: 'monto_mensual' as const,
      valor: null,
      proporcional: false,
    };
    expect(datosDeConcepto({ ...edicionDe(isr), nombre: 'ISR mensual', activo: false })).toMatchObject({
      proporcional: false,
      valor: null,
      formaDeCalculo: 'monto_mensual',
      nombre: 'ISR mensual',
      activo: false,
    });
    const destajo = {
      ...concepto,
      claveDeSistema: 'destajo',
      formaDeCalculo: 'por_unidad' as const,
      unidad: 'quintal',
      valor: '12.0000',
      proporcional: false,
    };
    expect(datosDeConcepto(edicionDe(destajo))).toMatchObject({
      unidad: 'quintal',
      valor: '12.0000',
      proporcional: false,
    });
  });

  it('pide los datos que corresponden a cada forma de calcular', () => {
    expect(camposQueAplican('por_unidad', null, null)).toMatchObject({ valor: true, unidad: true, formula: false });
    expect(camposQueAplican('porcentaje', null, 'conceptos')).toMatchObject({ base: true, conceptosBase: true });
    expect(camposQueAplican('sistema', null, null)).toMatchObject({ valor: false, formula: false });
    expect(camposQueAplican('monto_fijo', 'bonificacion_productividad_documentada', null).referencia).toBe(true);
  });
});

describe('naturalezas', () => {
  it('no ofrece las que solo pone el motor, salvo la que el concepto ya tiene', () => {
    expect(opcionesDeNaturaleza(null).map((o) => o.valor)).not.toContain('isr');
    expect(opcionesDeNaturaleza('isr').map((o) => o.valor)).toContain('isr');
  });

  it('las ofrece agrupadas por tipo y por nombre dentro de cada grupo', () => {
    const ingresos = opcionesDeNaturaleza(null).filter((o) => o.grupo === 'Ingresos');
    const nombres = ingresos.map((o) => o.texto);
    expect(nombres).toEqual([...nombres].sort((a, b) => a.localeCompare(b, 'es')));
  });

  it('conoce el tipo y el nombre de cada una', () => {
    expect(tipoDeNaturaleza('anticipo')).toBe('descuento');
    expect(tipoDeNaturaleza('inventada')).toBeNull();
    expect(nombreDeNaturaleza('aguinaldo')).toBe('Aguinaldo');
    expect(nombreDeNaturaleza('inventada')).toBe('inventada');
  });
});

describe('la base y la fórmula', () => {
  it('no ofrecen el reintegro de un descuento', () => {
    const conceptos = [{ naturaleza: 'salario_ordinario' }, { naturaleza: 'reintegro_de_descuento' }];
    expect(conceptosQueCalculan(conceptos)).toEqual([{ naturaleza: 'salario_ordinario' }]);
  });

  it('la ayuda de lo devengado dice qué no suma', () => {
    expect(AYUDAS_DE_BASE.devengado).toBe('Lo devengado, sin reintegros de descuentos ni deudas condonadas.');
  });
});
