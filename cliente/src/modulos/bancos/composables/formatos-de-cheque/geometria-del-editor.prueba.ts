import { describe, expect, it } from 'vitest';
import { formatoDeEjemplo } from './ejemplos-de-formato';
import { cajaDelLugar, cajasDelEditor, capaDelLugar, fantasmasDelEditor } from './geometria-del-editor';

describe('cajaDelLugar', () => {
  it('suma el desplazamiento de la calibración', () => {
    const formato = formatoDeEjemplo();
    formato.desplazamiento = { xMm: 2, yMm: -1 };
    expect(cajaDelLugar(formato, 'beneficiario')).toMatchObject({ xMm: 27, yMm: 23, anchoMm: 105, visible: true });
  });

  it('el alto es el de un renglón con la letra del formato (o la del campo)', () => {
    const formato = formatoDeEjemplo();
    expect(cajaDelLugar(formato, 'beneficiario')?.altoMm).toBeCloseTo(10 * 0.3528 * 1.2, 6);
    formato.beneficiario.tamanoPt = 20;
    expect(cajaDelLugar(formato, 'beneficiario')?.altoMm).toBeCloseTo(20 * 0.3528 * 1.2, 6);
  });

  it('la segunda línea de las letras se ve según el primer renglón', () => {
    const formato = formatoDeEjemplo();
    formato.montoEnLetras.visible = false;
    expect(cajaDelLugar(formato, 'montoEnLetras.segundaLinea')?.visible).toBe(false);
  });

  it('un campo que no se usa no tiene caja', () => {
    expect(cajaDelLugar(formatoDeEjemplo(), 'talonFecha')).toBeNull();
  });
});

describe('cajasDelEditor', () => {
  it('trae una por cada lugar usado, en el orden de la lista', () => {
    const claves = cajasDelEditor(formatoDeEjemplo()).map((caja) => caja.clave);
    expect(claves).toEqual([
      'fecha.lugarYFecha',
      'beneficiario',
      'montoEnNumeros',
      'montoEnLetras',
      'montoEnLetras.segundaLinea',
      'noNegociable',
      'paraAbonoEnCuenta',
    ]);
  });
});

describe('fantasmasDelEditor', () => {
  it('sin capa de abajo no hay fantasmas', () => {
    expect(fantasmasDelEditor(formatoDeEjemplo(), null)).toEqual([]);
  });

  it('solo los campos que se movieron, donde estaban', () => {
    const base = formatoDeEjemplo();
    const editado = formatoDeEjemplo();
    editado.beneficiario.xMm = 30;
    const fantasmas = fantasmasDelEditor(editado, base);
    expect(fantasmas.map((f) => f.clave)).toEqual(['beneficiario']);
    expect(fantasmas[0]).toMatchObject({ xMm: 25, yMm: 24, anchoMm: 105 });
  });
});

describe('capaDelLugar', () => {
  it('en la base todo es de la base', () => {
    expect(capaDelLugar('base', { formato: formatoDeEjemplo(), deAbajo: null }, 'beneficiario')).toBe('base');
  });

  it('en la cuenta, lo que se movió es de la cuenta y lo demás sigue a la base', () => {
    const base = formatoDeEjemplo();
    const editado = formatoDeEjemplo();
    editado.beneficiario.yMm = 25;
    const formatos = { formato: editado, deAbajo: base };
    expect(capaDelLugar('cuenta', formatos, 'beneficiario')).toBe('cuenta');
    expect(capaDelLugar('cuenta', formatos, 'montoEnNumeros')).toBe('base');
  });
});
