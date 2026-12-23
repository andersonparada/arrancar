import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Cuenta, type DatosDeCuenta } from './cuenta.js';
import { Enlace } from './enlace.js';
import { EnlaceInvalido } from './errores.js';
import { MascaraDeCuentas } from './mascara-de-cuentas.js';
import { DEFINICIONES_DE_ROLES, rolesDeLosModulos } from './roles-de-enlace.js';
import { admiteCorriente, RUBROS_DE_RESULTADOS } from './rubros.js';

const empresa = Identificador.nuevo<'Empresa'>();
const mascara = MascaraDeCuentas.desde('9.9.99.99.999');

const DE_RESULTADOS = new Set<string>(RUBROS_DE_RESULTADOS);
const INGRESOS = new Set<string>(['ingresos_ordinarios', 'otros_ingresos']);

const cuenta = (rubro: DatosDeCuenta['rubro']) => {
  const resultados = DE_RESULTADOS.has(rubro ?? '');
  return Cuenta.crear(
    empresa,
    {
      codigo: '1',
      nombre: 'Cuenta',
      esDeDetalle: true,
      naturaleza: INGRESOS.has(rubro ?? '') ? 'acreedora' : 'deudora',
      tipo: resultados ? 'resultados' : 'balance',
      rubro,
      corriente: admiteCorriente(rubro!),
      claseDeFlujo: resultados ? null : rubro === 'efectivo' ? 'efectivo' : 'operacion',
      esMonetaria: false,
      pideTercero: false,
      pideCentroDeCosto: false,
      esDeControl: false,
      tratamientoFiscal: 'no_aplica',
      activo: true,
    },
    { mascara, padre: null },
  );
};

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

  it.each([
    ['aporte', 'capital', 'ingresos_ordinarios'],
    ['aporte', 'cuentas_por_pagar_partes_relacionadas', 'otros_gastos'],
    ['produccion_propia', 'costo_de_produccion', 'otros_ingresos'],
    ['compra_sin_factura', 'otros_activos', 'efectivo'],
    ['donacion_recibida', 'otros_ingresos', 'capital'],
    ['existencia_inicial', 'costo_de_ventas', 'otros_ingresos'],
  ] as const)('la entrada por %s admite %s y rechaza %s', (causa, admitido, rechazado) => {
    const enlazar = (rubro: DatosDeCuenta['rubro']) =>
      Enlace.crear(empresa, { rol: 'entradas_sin_compra', llave: { id: causa, nombre: causa }, cuenta: cuenta(rubro) });

    expect(() => enlazar(admitido)).not.toThrow();
    expect(() => enlazar(rechazado)).toThrow(EnlaceInvalido);
  });

  it('la entrada por otra causa no tiene límite', () => {
    const otra = { id: 'otra', nombre: 'Otra' };

    expect(() =>
      Enlace.crear(empresa, { rol: 'entradas_sin_compra', llave: otra, cuenta: cuenta('ingresos_ordinarios') }),
    ).not.toThrow();
  });

  it.each(['reservas', 'resultado_del_ejercicio', 'superavit_por_revaluacion'] as const)(
    'el retiro del propietario no admite %s',
    (rubro) => {
      const datos = { rol: 'retiros_del_propietario' as const, llave: null, cuenta: cuenta(rubro) };

      expect(() => Enlace.crear(empresa, datos)).toThrow(EnlaceInvalido);
    },
  );

  it('apertura por regularizar se ofrece con solo Inventarios o solo Libro de compras', () => {
    for (const modulo of ['inventarios', 'libro-de-compras'])
      expect(rolesDeLosModulos(new Set([modulo]))).toContain('apertura_por_regularizar');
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

describe('roles según los módulos activos (MOD-VIS-5)', () => {
  const con = (...modulos: string[]) => rolesDeLosModulos(new Set(modulos));

  it('el puente de compras de inventario pide Inventarios', () => {
    expect(con('libro-de-compras')).not.toContain('puente_compras_de_inventario');
  });

  it('el efectivo de los retiros pide Planilla y Bancos; la cuenta bancaria no sale solo por Planilla', () => {
    expect(con('planilla')).not.toContain('efectivo_para_planilla');
    expect(con('planilla')).not.toContain('cuenta_bancaria');
    expect(con('planilla')).toContain('caja_general_de_planilla');
    expect(con('planilla', 'bancos')).toEqual(expect.arrayContaining(['efectivo_para_planilla', 'cuenta_bancaria']));
  });
});
