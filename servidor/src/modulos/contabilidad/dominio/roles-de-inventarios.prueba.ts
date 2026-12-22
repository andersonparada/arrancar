import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Cuenta, type DatosDeCuenta } from './cuenta.js';
import { Enlace } from './enlace.js';
import { EnlaceInvalido } from './errores.js';
import { MascaraDeCuentas } from './mascara-de-cuentas.js';
import { DEFINICIONES_DE_ROLES, rolesDeLosModulos } from './roles-de-enlace.js';

const empresa = Identificador.nuevo<'Empresa'>();
const mascara = MascaraDeCuentas.desde('9.9.99.99.999');

const cuenta = (rubro: DatosDeCuenta['rubro']) =>
  Cuenta.crear(
    empresa,
    {
      codigo: '1',
      nombre: 'Cuenta',
      esDeDetalle: true,
      naturaleza: 'deudora',
      tipo: rubro === 'costo_de_ventas' || rubro === 'otros_gastos' ? 'resultados' : 'balance',
      rubro,
      corriente: rubro === 'costo_de_ventas' || rubro === 'otros_gastos' || rubro === 'capital' ? null : true,
      claseDeFlujo: rubro === 'costo_de_ventas' || rubro === 'otros_gastos' ? null : 'operacion',
      esMonetaria: false,
      pideTercero: false,
      pideCentroDeCosto: false,
      esDeControl: false,
      tratamientoFiscal: 'no_aplica',
      activo: true,
    },
    { mascara, padre: null },
  );

const llave = { id: 'mercaderia', nombre: 'Mercadería' };

describe('roles de Inventarios', () => {
  it('inventario y costo de ventas solo admiten cuentas de su rubro', () => {
    const enlazar = (rol: 'inventario' | 'costo_de_ventas', rubro: DatosDeCuenta['rubro']) =>
      Enlace.crear(empresa, { rol, llave, cuenta: cuenta(rubro) });

    expect(() => enlazar('inventario', 'inventarios')).not.toThrow();
    expect(() => enlazar('costo_de_ventas', 'costo_de_ventas')).not.toThrow();
    expect(() => enlazar('inventario', 'efectivo')).toThrow(EnlaceInvalido);
    expect(() => enlazar('costo_de_ventas', 'otros_gastos')).toThrow(EnlaceInvalido);
  });

  it('las entradas sin compra no admiten cuenta general', () => {
    const general = { rol: 'entradas_sin_compra' as const, llave: null, cuenta: cuenta('capital') };

    expect(() => Enlace.crear(empresa, general)).toThrow(EnlaceInvalido);
  });

  it('el retiro del propietario nunca va a una cuenta de resultados', () => {
    const enlazar = (rubro: DatosDeCuenta['rubro']) =>
      Enlace.crear(empresa, { rol: 'retiros_del_propietario', llave: null, cuenta: cuenta(rubro) });

    expect(() => enlazar('capital')).not.toThrow();
    expect(() => enlazar('otros_gastos')).toThrow(EnlaceInvalido);
  });

  it('se ofrecen con Inventarios activo; con él apagado no aparece la cuenta de inventario', () => {
    expect(rolesDeLosModulos(new Set(['inventarios']))).toEqual(
      expect.arrayContaining(['inventario', 'costo_de_ventas', 'puente_compras_de_inventario', 'otros_ingresos']),
    );
    expect(rolesDeLosModulos(new Set(['libro-de-compras']))).not.toContain('inventario');
    expect(DEFINICIONES_DE_ROLES.puente_compras_de_inventario.esDeAuxiliar).toBe(true);
  });
});
