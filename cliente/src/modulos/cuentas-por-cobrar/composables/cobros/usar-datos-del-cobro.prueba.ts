import { describe, expect, it } from 'vitest';
import { opcionesDeClientes, opcionesDeCuentas } from './usar-datos-del-cobro';

describe('opciones de la pantalla Cobrar', () => {
  it('los clientes salen por nombre, con el NIT para distinguirlos', () => {
    const opciones = opcionesDeClientes([
      { id: '2', nombre: 'Zeta', nit: null },
      { id: '1', nombre: 'Álvarez', nit: '1234567K' },
    ]);
    expect(opciones[0]!.texto).toBe('Elija un cliente');
    expect(opciones[1]!.texto).toBe('Álvarez · NIT 1234567-K');
    expect(opciones[2]!.texto).toBe('Zeta');
    expect(opciones[1]!.valor).toBe('1');
    expect(opciones[2]!.valor).toBe('2');
  });

  it('las cuentas dejan fuera lo inactivo y las tarjetas de crédito', () => {
    const opciones = opcionesDeCuentas([
      { id: 'a', nombre: 'Monetaria', tipo: 'monetaria', bancoNombre: 'Banrural', activo: true },
      { id: 'b', nombre: 'Vieja', tipo: 'ahorro', bancoNombre: null, activo: false },
      { id: 'c', nombre: 'Visa', tipo: 'tarjeta_de_credito', bancoNombre: null, activo: true },
    ]);
    expect(opciones.map(({ valor }) => valor)).toEqual([null, 'a']);
    expect(opciones[1]!.texto).toBe('Monetaria · Banrural');
  });
});
