import { describe, expect, it } from 'vitest';
import { ControlesInvalidos, exigirControlesCoherentes, type ControlesDeVentas } from './controles-de-ventas.js';

const controles = (cambios: Partial<ControlesDeVentas> = {}): ControlesDeVentas => ({
  topeDeDescuentoSinPermiso: 5,
  topeMaximoDeDescuento: 20,
  topeDeGasto: '100.00',
  minutosDeBloqueo: 5,
  sinExistencia: 'descarga_pendiente',
  loteVencido: 'bloquear',
  alExcederElLimiteDeCredito: 'pedir_permiso',
  arqueoCiego: 'segun_usuarios',
  toleranciaDeCierre: '1.00',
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
});
