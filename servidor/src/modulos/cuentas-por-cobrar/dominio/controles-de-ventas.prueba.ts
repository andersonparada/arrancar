import { describe, expect, it } from 'vitest';
import {
  ControlesInvalidos,
  exigirControlesCoherentes,
  topesSubidos,
  type ControlesDeVentas,
} from './controles-de-ventas.js';

const controles = (cambios: Partial<ControlesDeVentas> = {}): ControlesDeVentas => ({
  topeDeDescuentoSinPermiso: 5,
  topeMaximoDeDescuento: 20,
  topeDeGasto: '100.00',
  topeDeCobroDirecto: '0.00',
  minutosDeBloqueo: 5,
  sinExistencia: 'descarga_pendiente',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'pedir_permiso',
  arqueoCiego: 'segun_usuarios',
  toleranciaDeCierre: '1.00',
  montoDeDevolucionSinAutorizacion: '0.00',
  diasParaAceptarDevoluciones: null,
  ...cambios,
});

describe('controles de ventas', () => {
  it('acepta controles coherentes', () => {
    expect(() => exigirControlesCoherentes(controles())).not.toThrow();
  });

  it('el descuento sin permiso no pasa del máximo', () => {
    const incoherentes = controles({ topeDeDescuentoSinPermiso: 30 });

    expect(() => exigirControlesCoherentes(incoherentes)).toThrow(ControlesInvalidos);
  });

  it('la tolerancia de cierre llega a Q100.00 y no más', () => {
    expect(() => exigirControlesCoherentes(controles({ toleranciaDeCierre: '100.00' }))).not.toThrow();
    expect(() => exigirControlesCoherentes(controles({ toleranciaDeCierre: '100.01' }))).toThrow(ControlesInvalidos);
  });

  it('rechaza el tope de gasto y la tolerancia negativos', () => {
    expect(() => exigirControlesCoherentes(controles({ topeDeGasto: '-5.00' }))).toThrow(ControlesInvalidos);
    expect(() => exigirControlesCoherentes(controles({ toleranciaDeCierre: '-1.00' }))).toThrow(ControlesInvalidos);
  });

  it('rechaza el tope del cobro sin caja ni banco negativo', () => {
    expect(() => exigirControlesCoherentes(controles({ topeDeCobroDirecto: '-0.01' }))).toThrow(ControlesInvalidos);
  });
});

describe('topes que piden otra persona', () => {
  it('cuenta solo los que suben, el del cobro directo y el de gasto', () => {
    const antes = controles({ topeDeCobroDirecto: '50.00' });
    const despues = controles({ topeDeCobroDirecto: '50.01', topeDeGasto: '10.00', toleranciaDeCierre: '90.00' });

    expect(topesSubidos(antes, despues)).toEqual([{ nombre: 'topeDeCobroDirecto', antes: '50.00', despues: '50.01' }]);
  });

  it('bajarlos o dejarlos igual no pide a nadie', () => {
    expect(topesSubidos(controles(), controles({ topeDeGasto: '99.99' }))).toEqual([]);
  });
});
