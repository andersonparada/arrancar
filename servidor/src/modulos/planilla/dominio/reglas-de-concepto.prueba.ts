import { describe, expect, it } from 'vitest';
import { datosDeEjemplo } from './conceptos-de-ejemplo.soporte.js';
import {
  ConceptoInvalido,
  NaturalezaDeSistema,
  NaturalezaNoAdmiteTipo,
  ReferenciaDeProductividadRequerida,
} from './errores-de-concepto.js';
import { normalizarValor, validarDatosDeConcepto } from './reglas-de-concepto.js';

const validar = (cambios: Parameters<typeof datosDeEjemplo>[0] = {}, esDeSistema = false) =>
  validarDatosDeConcepto(datosDeEjemplo(cambios), esDeSistema);

describe('valor de un concepto', () => {
  it.each([
    ['12', '12.0000'],
    ['12.5', '12.5000'],
    ['0.0001', '0.0001'],
    ['007.25', '7.2500'],
    ['0', '0.0000'],
  ])('«%s» queda como %s, sin pasar por float', (escrito, canonico) => {
    expect(normalizarValor(escrito)).toBe(canonico);
  });

  it.each(['-1', '1.12345', 'abc', '1,5', '12345678901'])('rechaza «%s»', (valor) => {
    expect(() => validar({ valor })).toThrow(ConceptoInvalido);
  });

  it('un porcentaje no pasa de 100', () => {
    const porcentaje = { formaDeCalculo: 'porcentaje' as const, baseDePorcentaje: 'ordinario' as const };

    expect(validar({ ...porcentaje, valor: '100' }).valor).toBe('100.0000');
    expect(() => validar({ ...porcentaje, valor: '100.0001' })).toThrow(ConceptoInvalido);
  });
});

describe('reglas de un concepto', () => {
  it('limpia los espacios y deja el valor canónico', () => {
    const datos = validar({ nombre: '  Bono de asistencia ', nombreEnRecibo: '  ', valor: ' 100 ' });

    expect(datos).toMatchObject({ nombre: 'Bono de asistencia', nombreEnRecibo: null, valor: '100.0000' });
  });

  it.each(['bono', 'BONO-1', '', 'A'.repeat(17), 'BONO ASISTENCIA'])('rechaza el código «%s»', (codigo) => {
    expect(() => validar({ codigo })).toThrow(ConceptoInvalido);
  });

  it('la naturaleza fija el tipo', () => {
    expect(() => validar({ tipo: 'descuento' })).toThrow(NaturalezaNoAdmiteTipo);
    expect(() => validar({ naturaleza: 'inventada' as never })).toThrow(ConceptoInvalido);
  });

  it('las naturalezas del motor son solo de los conceptos de sistema', () => {
    const aporte = { tipo: 'aporte_patronal' as const, naturaleza: 'igss_patronal' as const };

    expect(() => validar(aporte)).toThrow(NaturalezaDeSistema);
    expect(validar({ ...aporte, formaDeCalculo: 'sistema' }, true).naturaleza).toBe('igss_patronal');
  });

  it('la forma «sistema» es solo de los conceptos de sistema', () => {
    expect(() => validar({ formaDeCalculo: 'sistema' })).toThrow(ConceptoInvalido);
  });

  it('la forma «fórmula» lleva su texto, y solo ella', () => {
    expect(() => validar({ formaDeCalculo: 'formula' })).toThrow(ConceptoInvalido);
    expect(() => validar({ formulaTexto: 'salario_base * 0.1' })).toThrow(ConceptoInvalido);
    const datos = validar({ formaDeCalculo: 'formula', formulaTexto: '  salario_base * 0.1 ' });
    expect(datos.formulaTexto).toBe('salario_base * 0.1');
  });

  it('el cálculo por unidad lleva la unidad, y solo él', () => {
    expect(() => validar({ formaDeCalculo: 'por_unidad' })).toThrow(ConceptoInvalido);
    expect(() => validar({ unidad: 'quintal' })).toThrow(ConceptoInvalido);
    expect(validar({ formaDeCalculo: 'por_unidad', unidad: 'quintal' }).unidad).toBe('quintal');
  });

  it('solo el porcentaje lleva conceptos base', () => {
    expect(() => validar({ formaDeCalculo: 'monto_fijo' as const, valor: '5', conceptosBaseIds: ['x'] })).toThrow(
      ConceptoInvalido,
    );
  });

  it('el porcentaje lleva su base; la suma de conceptos lleva los conceptos y las otras bases no', () => {
    const porcentaje = { formaDeCalculo: 'porcentaje' as const, valor: '5' };

    expect(() => validar(porcentaje)).toThrow(ConceptoInvalido);
    expect(() => validar({ ...porcentaje, baseDePorcentaje: 'conceptos' })).toThrow(ConceptoInvalido);
    expect(() => validar({ ...porcentaje, baseDePorcentaje: 'isr', conceptosBaseIds: ['x'] })).toThrow(
      ConceptoInvalido,
    );
    expect(() => validar({ baseDePorcentaje: 'isr' })).toThrow(ConceptoInvalido);
    expect(validar({ ...porcentaje, baseDePorcentaje: 'conceptos', conceptosBaseIds: ['x'] })).toBeDefined();
  });

  it('la productividad documentada exige su referencia (C5) y nadie más la lleva', () => {
    const productividad = { naturaleza: 'bonificacion_productividad_documentada' as const };

    expect(() => validar(productividad)).toThrow(ReferenciaDeProductividadRequerida);
    expect(() => validar({ ...productividad, referenciaDeProductividad: 'corto' })).toThrow(ConceptoInvalido);
    expect(validar({ ...productividad, referenciaDeProductividad: 'Sistema de metas de cosecha 2026' })).toBeDefined();
    expect(() => validar({ referenciaDeProductividad: 'Sistema de metas de cosecha 2026' })).toThrow(ConceptoInvalido);
  });

  it('el orden en el recibo va de 0 a 32,000', () => {
    expect(() => validar({ ordenEnRecibo: -1 })).toThrow(ConceptoInvalido);
    expect(() => validar({ ordenEnRecibo: 32001 })).toThrow(ConceptoInvalido);
    expect(() => validar({ ordenEnRecibo: 1.5 })).toThrow(ConceptoInvalido);
  });
});
