import { describe, expect, it } from 'vitest';
import { documentoYaLigado } from './errores-de-salidas.js';

describe('el documento ya respalda otra venta de ganado', () => {
  it('dice cuál y qué hacer, con Ventas y cobros activo', () => {
    expect(documentoYaLigado('3/2027', { conVentasYCobros: true })).toMatchObject({
      codigo: 'documento_de_venta_ya_ligado',
      message:
        'El documento ya respalda la venta de ganado 3/2027. Si cubre las dos y los animales son de la misma finca, ' +
        'desligue y anule las dos ventas de ganado y regístrelas como una sola. ' +
        'Si cada una tiene su venta en Ventas y cobros, ligue esa.',
    });
  });

  it('no dice el número de una venta que no se ve ni nombra un módulo apagado', () => {
    const { message } = documentoYaLigado(null, { conVentasYCobros: false });

    expect(message).toContain('El documento ya respalda otra venta de ganado.');
    expect(message).not.toContain('Ventas y cobros');
  });
});
