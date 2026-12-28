import { describe, expect, it } from 'vitest';
import { avisoDeInstalacionQueSeDeja } from './instalacion-al-trasladar';

const lote = { instalacionId: 'g1', instalacionNombre: 'Galpón 1' };
const aOtraFinca = { cruzaDeFinca: true, soloUnaParte: false };

describe('instalación al trasladar un lote', () => {
  it('avisa que la deja al viajar completo a otra finca', () => {
    expect(avisoDeInstalacionQueSeDeja(lote, aOtraFinca)).toBe(' El lote deja su instalación «Galpón 1».');
  });

  it('no avisa dentro de la finca, con una parte, sin instalación ni sin lote', () => {
    expect(avisoDeInstalacionQueSeDeja(lote, { ...aOtraFinca, cruzaDeFinca: false })).toBe('');
    expect(avisoDeInstalacionQueSeDeja(lote, { ...aOtraFinca, soloUnaParte: true })).toBe('');
    expect(avisoDeInstalacionQueSeDeja({ instalacionId: null }, aOtraFinca)).toBe('');
    expect(avisoDeInstalacionQueSeDeja(undefined, aOtraFinca)).toBe('');
  });
});
