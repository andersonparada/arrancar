import { describe, expect, it } from 'vitest';
import {
  camposDePrueba,
  camposSinValor,
  errorDeDatoDeEjemplo,
  insertarEnFormula,
  problemaAntesDeProbar,
  solicitudDePrueba,
  valoresVigentes,
} from './edicion-de-formula';

const usos = {
  variables: ['salario_base', 'afiliado_igss'],
  parametros: ['igss_laboral_pct'],
  conceptos: ['BONO'],
};

describe('insertarEnFormula', () => {
  it('en una fórmula vacía pone el fragmento solo', () => {
    expect(insertarEnFormula('', 'salario_base')).toBe('salario_base');
  });

  it('separa con un espacio lo que ya estaba escrito', () => {
    expect(insertarEnFormula('min(salario_base * 0.10,  ', '500')).toBe('min(salario_base * 0.10, 500');
    expect(insertarEnFormula('salario_base *', 'dias_pagados')).toBe('salario_base * dias_pagados');
  });

  it('después de un paréntesis que abre no deja espacio', () => {
    expect(insertarEnFormula('redondear(', 'devengado')).toBe('redondear(devengado');
  });
});

describe('datos de ejemplo', () => {
  const campos = camposDePrueba(usos);

  it('pide cada dato que la fórmula usa, con el nombre con que el servidor lo reporta', () => {
    expect(campos.map((campo) => campo.nombre)).toEqual([
      'salario_base',
      'afiliado_igss',
      'param.igss_laboral_pct',
      'BONO',
    ]);
    expect(campos[0]?.ayuda).not.toBe('');
  });

  it('marca los que siguen sin valor', () => {
    expect(camposSinValor(campos, { salario_base: '3500', BONO: '  ' })).toEqual([
      'afiliado_igss',
      'param.igss_laboral_pct',
      'BONO',
    ]);
  });

  it('reparte lo escrito por clase de dato, sin `param.` en la clave y con punto decimal', () => {
    const solicitud = solicitudDePrueba('x', campos, {
      salario_base: ' 3500,50 ',
      'param.igss_laboral_pct': '4.83',
      BONO: '',
    });
    expect(solicitud).toEqual({
      formulaTexto: 'x',
      variables: { salario_base: '3500.50' },
      parametros: { igss_laboral_pct: '4.83' },
      conceptos: {},
    });
  });

  it('al cambiar la fórmula suelta los valores de datos que ya no se usan', () => {
    const otros = camposDePrueba({ variables: ['salario_base'], parametros: [], conceptos: [] });
    expect(valoresVigentes({ salario_base: '1', BONO: '2' }, otros)).toEqual({ salario_base: '1' });
  });

  it('avisa un número mal escrito pero no un campo vacío', () => {
    expect(errorDeDatoDeEjemplo('')).toBeNull();
    expect(errorDeDatoDeEjemplo('3500.50')).toBeNull();
    expect(errorDeDatoDeEjemplo('3,5')).toBeNull();
    expect(errorDeDatoDeEjemplo('mil')).toContain('número');
    expect(errorDeDatoDeEjemplo('1.23456')).toContain('4 decimales');
  });

  it('no deja probar una fórmula vacía ni con datos de ejemplo mal escritos', () => {
    expect(problemaAntesDeProbar('  ', campos, {})).toContain('Escriba la fórmula');
    expect(problemaAntesDeProbar('x', campos, { salario_base: 'mil' })).toContain('Revise los datos de ejemplo');
    expect(problemaAntesDeProbar('x', campos, { salario_base: '3500' })).toBeNull();
  });
});
