import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { avisoDeEnlace, type CuentaDelAviso } from './aviso-de-enlace.js';
import { Cuenta, type CuentaId, type DatosDeCuenta } from './cuenta.js';
import { Enlace } from './enlace.js';
import { EnlaceInvalido } from './errores.js';
import { MascaraDeCuentas } from './mascara-de-cuentas.js';

const empresa = Identificador.nuevo<'Empresa'>();
const mascara = MascaraDeCuentas.desde('9.9.99.99.999');

const cuenta = (cambios: Partial<DatosDeCuenta>) =>
  Cuenta.crear(
    empresa,
    {
      codigo: '1',
      nombre: 'Cuenta',
      esDeDetalle: true,
      naturaleza: 'deudora',
      tipo: 'resultados',
      rubro: 'gastos_de_administracion',
      corriente: false,
      claseDeFlujo: null,
      esMonetaria: false,
      pideTercero: false,
      pideCentroDeCosto: false,
      esDeControl: false,
      tratamientoFiscal: 'no_aplica',
      activo: true,
      ...cambios,
    },
    { mascara, padre: null },
  );

const enElGasto = (cuentaElegida: Cuenta) =>
  Enlace.crear(empresa, { rol: 'gasto_por_concepto', llave: null, cuenta: cuentaElegida });

const ingreso = () => cuenta({ naturaleza: 'acreedora', rubro: 'otros_ingresos' });

describe('cuentas que admite «Gasto por concepto»', () => {
  it('rechaza las de rubro de ingresos', () => {
    expect(() => enElGasto(ingreso())).toThrow(EnlaceInvalido);
  });

  it('admite una acreedora de costo (descuentos sobre compras) y las de balance', () => {
    expect(() => enElGasto(cuenta({ naturaleza: 'acreedora', rubro: 'costo_de_ventas' }))).not.toThrow();
    expect(() =>
      enElGasto(cuenta({ tipo: 'balance', rubro: 'activos_biologicos', claseDeFlujo: 'operacion', corriente: true })),
    ).not.toThrow();
  });

  it('un enlace a ingresos guardado antes se vuelve a guardar igual; cambiarlo a otro ingreso no', () => {
    const anterior = ingreso();
    const guardado = Enlace.reconstruir({
      id: Identificador.nuevo<'Enlace'>(),
      empresaId: empresa,
      rol: 'gasto_por_concepto',
      llave: null,
      llaveNombre: null,
      cuentaId: anterior.id as CuentaId,
    });
    const cambiarA = (elegida: Cuenta) =>
      guardado.cambiarCuenta({ rol: 'gasto_por_concepto', llave: null, cuenta: elegida });

    expect(() => cambiarA(anterior)).not.toThrow();
    expect(() => cambiarA(ingreso())).toThrow(EnlaceInvalido);
  });
});

describe('aviso de una cuenta poco usual en el gasto', () => {
  const de = (cambios: Partial<CuentaDelAviso>) =>
    avisoDeEnlace('gasto_por_concepto', { rubro: null, tipo: 'balance', naturaleza: 'deudora', ...cambios });

  it('avisa en efectivo, pasivo y capital', () => {
    expect(de({ rubro: 'efectivo' })).toContain('efectivo');
    expect(de({ rubro: 'proveedores' })).toContain('pasivo');
    expect(de({ rubro: 'capital' })).toContain('capital');
    expect(de({ naturaleza: 'acreedora' })).toContain('pasivo o de capital');
  });

  it('no avisa en un gasto ni en un activo, ni en otros roles', () => {
    expect(de({ rubro: 'gastos_de_administracion', tipo: 'resultados' })).toBeNull();
    expect(de({ rubro: 'inventarios' })).toBeNull();
    expect(
      avisoDeEnlace('puente_de_apertura', { rubro: 'efectivo', tipo: 'balance', naturaleza: 'deudora' }),
    ).toBeNull();
  });
});
