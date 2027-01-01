import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ResponderLlavesDeEnlaceDeBancos } from './responder-llaves-de-enlace.js';

const operador = { empresaId: 'e-1' } as Operador;
let sembrado = false;
const responder = new ResponderLlavesDeEnlaceDeBancos(
  { listar: async () => [{ id: 'c-1', nombre: 'Monetaria', activo: true }] as never },
  {
    listar: async () => (sembrado ? ([{ id: 'k-1', nombre: 'Pago a proveedor', activo: false }] as never) : []),
  },
  { ejecutar: async () => void (sembrado = true) },
);

describe('responder llaves de enlace de Bancos', () => {
  it('ofrece las cuentas bancarias para el rol cuenta_bancaria', async () => {
    expect(await responder.ejecutar({ rol: 'cuenta_bancaria' }, operador)).toEqual([
      { llave: 'c-1', nombre: 'Monetaria', activo: true },
    ]);
  });

  it('ofrece los conceptos (también los inactivos), sembrándolos si la empresa aún no los tiene', async () => {
    expect(await responder.ejecutar({ rol: 'concepto_bancario' }, operador)).toEqual([
      { llave: 'k-1', nombre: 'Pago a proveedor', activo: false },
    ]);
  });

  it('de los demás roles no dice nada', async () => {
    expect(await responder.ejecutar({ rol: 'proveedores' }, operador)).toBeNull();
  });
});
