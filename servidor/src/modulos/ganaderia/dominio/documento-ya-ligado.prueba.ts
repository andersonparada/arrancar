import { describe, expect, it } from 'vitest';
import { documentoYaLigado, sePuedenJuntar } from './errores-de-salidas.js';

const JUNTAR = 'Si cubre las dos, desligue y anule las dos ventas de ganado y regístrelas como una sola.';
const conArete = { localidadId: 'finca', porLotes: false };

describe('el documento ya respalda otra venta de ganado', () => {
  it('si se pueden juntar, dice cuál y cómo, y con Ventas y cobros también la otra salida', () => {
    expect(documentoYaLigado('3/2027', { juntables: true, conVentasYCobros: true })).toMatchObject({
      codigo: 'documento_de_venta_ya_ligado',
      message: `El documento ya respalda la venta de ganado 3/2027. ${JUNTAR} Si cada una tiene su venta en Ventas y cobros, ligue esa.`,
    });
  });

  it('si no se pueden juntar, solo manda a la venta de cada una', () => {
    expect(documentoYaLigado('3/2027', { juntables: false, conVentasYCobros: true }).message).toBe(
      'El documento ya respalda la venta de ganado 3/2027. Ligue cada una de las dos a su propia venta de Ventas y cobros.',
    );
  });

  it('no dice el número de una venta que no se ve ni nombra un módulo apagado', () => {
    expect(documentoYaLigado(null, { juntables: false, conVentasYCobros: false }).message).toBe(
      'El documento ya respalda otra venta de ganado.',
    );
    expect(documentoYaLigado(null, { juntables: true, conVentasYCobros: false }).message).not.toContain(
      'Ventas y cobros',
    );
  });

  it.each([
    ['de la misma finca y forma', conArete, true],
    ['de otra finca', { ...conArete, localidadId: 'otra' }, false],
    ['una por arete y otra por cabezas', { ...conArete, porLotes: true }, false],
  ])('%s', (_caso, otra, juntables) => {
    expect(sePuedenJuntar(conArete, otra)).toBe(juntables);
  });
});
