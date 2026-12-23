import { describe, expect, it } from 'vitest';
import { exigirCuentaAparte } from './cuenta-cuadrada-por-otro.js';
import { EnlaceInvalido } from './errores.js';

describe('la cuenta de un costo de activo sin factura', () => {
  it.each(['puente_compras_de_activos', 'proveedores'] as const)('no puede ser la de %s, ni al revés', (rol) => {
    expect(() => exigirCuentaAparte('costos_manuales_de_activos', [rol])).toThrow(EnlaceInvalido);
    expect(() => exigirCuentaAparte(rol, ['costos_manuales_de_activos'])).toThrow('la cuadra otro módulo');
  });

  it('admite la mano de obra por asignar y las cuentas libres', () => {
    expect(() => exigirCuentaAparte('costos_manuales_de_activos', ['mano_de_obra_por_asignar'])).not.toThrow();
    expect(() => exigirCuentaAparte('costos_manuales_de_activos', [])).not.toThrow();
    expect(() => exigirCuentaAparte('proveedores', ['puente_compras_de_activos'])).not.toThrow();
  });
});
