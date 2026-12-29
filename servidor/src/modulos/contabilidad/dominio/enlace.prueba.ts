import { describe, expect, it } from 'vitest';
import { ROLES_DE_CUENTA } from '../../core/contratos/contabilidad.contratos.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { Cuenta, type DatosDeCuenta } from './cuenta.js';
import { Enlace } from './enlace.js';
import { CuentaInactiva, CuentaNoEsDeDetalle, EnlaceInvalido } from './errores.js';
import { MascaraDeCuentas } from './mascara-de-cuentas.js';
import { DEFINICIONES_DE_ROLES, rolesDeLosModulos } from './roles-de-enlace.js';

const empresa = Identificador.nuevo<'Empresa'>();
const mascara = MascaraDeCuentas.desde('9.9.99.99.999');

const datos = (cambios: Partial<DatosDeCuenta> = {}): DatosDeCuenta => ({
  codigo: '1',
  nombre: 'Caja',
  esDeDetalle: true,
  naturaleza: 'deudora',
  tipo: 'balance',
  rubro: 'efectivo',
  corriente: false,
  claseDeFlujo: 'efectivo',
  esMonetaria: false,
  pideTercero: false,
  pideCentroDeCosto: false,
  esDeControl: false,
  tratamientoFiscal: 'no_aplica',
  activo: true,
  ...cambios,
});

const cuenta = (cambios: Partial<DatosDeCuenta> = {}) =>
  Cuenta.crear(empresa, datos(cambios), { mascara, padre: null });

describe('Enlace', () => {
  it('une un rol con una cuenta de detalle activa', () => {
    const caja = cuenta();

    const enlace = Enlace.crear(empresa, { rol: 'puente_de_apertura', llave: null, cuenta: caja });

    expect(enlace.instantanea()).toMatchObject({ rol: 'puente_de_apertura', llave: null, llaveNombre: null });
    expect(enlace.cuentaId).toBe(caja.id);
  });

  it('guarda la llave con su nombre cuando el rol la lleva', () => {
    const enlace = Enlace.crear(empresa, {
      rol: 'cuenta_bancaria',
      llave: { id: 'b-1', nombre: 'Monetaria' },
      cuenta: cuenta(),
    });

    expect(enlace.instantanea()).toMatchObject({ llave: 'b-1', llaveNombre: 'Monetaria' });
  });

  it('rechaza una llave en un rol que no la lleva o una llave vacía', () => {
    const conLlave = (rol: 'iva_credito_fiscal' | 'cuenta_bancaria', id: string) =>
      Enlace.crear(empresa, { rol, llave: { id, nombre: 'X' }, cuenta: cuenta() });

    expect(() => conLlave('iva_credito_fiscal', 'x')).toThrow(EnlaceInvalido);
    expect(() => conLlave('cuenta_bancaria', ' ')).toThrow(EnlaceInvalido);
  });

  it('rechaza una cuenta de mayor o inactiva', () => {
    const mayor = cuenta({ esDeDetalle: false, rubro: null, claseDeFlujo: null });
    const inactiva = cuenta({ activo: false });

    expect(() => Enlace.crear(empresa, { rol: 'puente_de_apertura', llave: null, cuenta: mayor })).toThrow(
      CuentaNoEsDeDetalle,
    );
    expect(() => Enlace.crear(empresa, { rol: 'puente_de_apertura', llave: null, cuenta: inactiva })).toThrow(
      CuentaInactiva,
    );
  });

  it('otros ingresos de subproductos solo admite una cuenta de resultados acreedora (de ingreso)', () => {
    const ingreso = cuenta({
      codigo: '4',
      naturaleza: 'acreedora',
      tipo: 'resultados',
      rubro: 'otros_ingresos',
      claseDeFlujo: null,
    });
    const gasto = cuenta({ codigo: '5', tipo: 'resultados', rubro: 'otros_gastos', claseDeFlujo: null });
    for (const rol of ['otros_ingresos_de_subproductos', 'otros_ingresos'] as const) {
      expect(Enlace.crear(empresa, { rol, llave: null, cuenta: ingreso }).rol).toBe(rol);
      expect(() => Enlace.crear(empresa, { rol, llave: null, cuenta: cuenta() })).toThrow(EnlaceInvalido);
      expect(() => Enlace.crear(empresa, { rol, llave: null, cuenta: gasto })).toThrow(EnlaceInvalido);
    }
  });

  it('cambiar la cuenta conserva el rol y la llave y actualiza el nombre de la llave', () => {
    const enlace = Enlace.crear(empresa, {
      rol: 'cuenta_bancaria',
      llave: { id: 'b-1', nombre: 'Vieja' },
      cuenta: cuenta(),
    });
    const otra = cuenta({ codigo: '2', nombre: 'Otra' });

    enlace.cambiarCuenta({ rol: 'cuenta_bancaria', llave: { id: 'b-1', nombre: 'Nueva' }, cuenta: otra });

    expect(enlace.instantanea()).toMatchObject({ rol: 'cuenta_bancaria', llave: 'b-1', llaveNombre: 'Nueva' });
    expect(enlace.cuentaId).toBe(otra.id);
  });
});

describe('catálogo de roles', () => {
  it('los roles de auxiliar son los del dictamen de §5.3; los que el contador salda a mano o nadie extingue no lo son', () => {
    const auxiliares = ROLES_DE_CUENTA.filter((rol) => DEFINICIONES_DE_ROLES[rol].esDeAuxiliar);

    expect(auxiliares.sort()).toEqual(
      [
        'proveedores',
        'retencion_por_pagar',
        'documentos_por_asignar',
        'pagos_por_aplicar',
        'efectivo_para_pagos',
        'cuenta_bancaria',
        'caja_chica',
        'anticipos_por_liquidar',
        'activo_fijo',
        'depreciacion_acumulada',
        'construcciones_en_curso',
        'cultivos_en_proceso',
        'plantaciones_en_formacion',
        'costos_agricolas_por_distribuir',
        'clientes',
        'anticipos_de_clientes',
        'clientes_por_facturar',
        'provision_aguinaldo',
        'provision_bono_14',
        'provision_vacaciones',
        'provision_indemnizacion',
        'inventario',
        'puente_compras_de_inventario',
        'estimacion_de_deterioro_de_inventarios',
        'mercaderia_recibida_por_facturar',
      ].sort(),
    );
  });

  it.each([
    'saldos_por_regularizar',
    'cuentas_por_cobrar_a_empleados',
    'iva_credito_fiscal',
    'puente_de_apertura',
  ] as const)('%s no es de auxiliar: no se vigila con una cuenta de control', (rol) => {
    expect(DEFINICIONES_DE_ROLES[rol].esDeAuxiliar).toBe(false);
  });

  it('retenciones_de_apertura es de balance, sin auxiliar ni llave, de Cuentas por pagar y según la operación (no toda empresa retiene)', () => {
    const definicion = DEFINICIONES_DE_ROLES.retenciones_de_apertura;

    expect(definicion.esDeAuxiliar).toBe(false);
    expect(definicion.admiteLlave).toBe(false);
    expect(definicion.modulos).toEqual(['cuentas-por-pagar']);
    expect(definicion.opcional).toBe(false);
    expect(definicion.segunOperacion).toBe(true);
  });

  it('describe todos los roles del contrato, cada uno con al menos un módulo y un nombre', () => {
    for (const rol of ROLES_DE_CUENTA) {
      const definicion = DEFINICIONES_DE_ROLES[rol];
      expect(definicion.nombre.length, rol).toBeGreaterThan(0);
      expect(definicion.modulos.length, rol).toBeGreaterThan(0);
      expect(definicion.admiteLlave, rol).toBe(definicion.nombreDeLlave !== null);
    }
  });

  it('los roles con llave son los que el diseño nombra (§3.9)', () => {
    const conLlave = ROLES_DE_CUENTA.filter((rol) => DEFINICIONES_DE_ROLES[rol].admiteLlave);

    expect(conLlave).toEqual([
      'proveedores',
      'retencion_por_pagar',
      'gasto_por_concepto',
      'costos_manuales_de_activos',
      'cuenta_bancaria',
      'concepto_bancario',
      'caja_chica',
      'otros_ingresos',
      'activo_fijo',
      'depreciacion_acumulada',
      'gasto_de_depreciacion',
      'cultivos_en_proceso',
      'plantaciones_en_formacion',
      'costos_agricolas_por_distribuir',
      'perdidas_agricolas',
      'costos_agricolas_no_absorbidos',
      'planilla_administracion',
      'planilla_ventas',
      'mano_de_obra_de_produccion',
      'mano_de_obra_por_asignar',
      'cuotas_de_seguridad_social_por_pagar',
      'ajustes_de_neto_de_planilla',
      'inventario',
      'costo_de_ventas',
      'entradas_sin_compra',
      'donaciones_y_muestras',
      'faltantes_de_inventario',
      'ingresos_por_ventas',
      'gastos_del_dinero_guardado',
      'costos_pasados_a_produccion',
    ]);
  });

  it('solo se enseñan los roles de los módulos activos; los de Contabilidad, siempre', () => {
    const roles = rolesDeLosModulos(new Set(['contabilidad', 'multimoneda']));

    expect(roles).toContain('puente_de_apertura');
    expect(roles).toContain('diferencial_realizado_ganancia');
    expect(roles).not.toContain('cuenta_bancaria');
  });

  it.each([
    ['cultivos', ['otros_ingresos', 'apertura_por_regularizar']],
    ['libro-de-compras', ['otros_ingresos']],
    ['activos-fijos', ['otros_ingresos']],
  ])('con %s se enseñan los roles que sus reglas usan sin alternativa', (modulo, esperados) => {
    expect(rolesDeLosModulos(new Set(['contabilidad', modulo]))).toEqual(expect.arrayContaining(esperados));
  });

  it('solo con Contabilidad no se enseñan «Otros ingresos» ni «Apertura por regularizar»', () => {
    const roles = rolesDeLosModulos(new Set(['contabilidad']));

    expect(roles).not.toContain('otros_ingresos');
    expect(roles).not.toContain('apertura_por_regularizar');
  });

  it('los roles de Cultivos solo se enseñan con el módulo activo y llevan los nombres NIIF del contador', () => {
    const sin = rolesDeLosModulos(new Set(['contabilidad']));
    const con = rolesDeLosModulos(new Set(['contabilidad', 'cultivos']));

    expect(sin).not.toContain('cultivos_en_proceso');
    expect(con).toEqual(
      expect.arrayContaining([
        'cultivos_en_proceso',
        'plantaciones_en_formacion',
        'jornales_por_pagar',
        'costos_agricolas_por_distribuir',
        'perdidas_agricolas',
        'variacion_de_produccion_agricola',
        'costos_agricolas_no_absorbidos',
        'prestaciones_por_pagar',
        'cuotas_patronales_por_pagar',
        'otros_ingresos_de_subproductos',
        'deterioro_de_produccion_agricola',
        'ingresos_por_produccion_en_formacion',
        'renta_en_especie_por_pagar',
      ]),
    );
    expect(DEFINICIONES_DE_ROLES.cultivos_en_proceso.nombre).toContain('Activos biológicos corrientes');
    expect(DEFINICIONES_DE_ROLES.plantaciones_en_formacion.nombre).toContain('Plantaciones en desarrollo');
  });
});

describe('la llave de recuperación de costos y los roles que nunca son de ingresos (CT-INV-b)', () => {
  const resultados = { tipo: 'resultados', claseDeFlujo: 'operacion', codigo: '6' } as const;
  const ingreso = () => cuenta({ ...resultados, naturaleza: 'acreedora', rubro: 'otros_ingresos' });
  const gasto = () => cuenta({ ...resultados, naturaleza: 'deudora', rubro: 'gastos_de_administracion' });
  const recuperacion = { id: 'recuperacion_de_costos', nombre: 'Recuperación de costos' };

  it('la llave es opcional y, como la cuenta general, solo admite una cuenta de resultados acreedora', () => {
    const enlazar = (llave: typeof recuperacion | null, destino: Cuenta) =>
      Enlace.crear(empresa, { rol: 'otros_ingresos', llave, cuenta: destino });

    expect(DEFINICIONES_DE_ROLES.otros_ingresos).toMatchObject({ llaveObligatoria: false, generalObligatoria: false });
    expect(enlazar(recuperacion, ingreso()).instantanea().llave).toBe('recuperacion_de_costos');
    expect(() => enlazar(recuperacion, gasto())).toThrow(EnlaceInvalido);
    expect(() => enlazar(recuperacion, cuenta())).toThrow(EnlaceInvalido);
    expect(enlazar(null, ingreso()).instantanea().llave).toBeNull();
    expect(() => enlazar(null, gasto())).toThrow(EnlaceInvalido);
  });

  it.each([
    'faltantes_de_inventario',
    'donaciones_y_muestras',
    'consumo_sin_concepto',
    'deterioro_de_inventarios',
  ] as const)('%s no admite una cuenta de ingresos, con o sin llave', (rol) => {
    const llave = DEFINICIONES_DE_ROLES[rol].admiteLlave ? { id: 'k', nombre: 'K' } : null;

    expect(() => Enlace.crear(empresa, { rol, llave, cuenta: ingreso() })).toThrow(EnlaceInvalido);
    expect(Enlace.crear(empresa, { rol, llave, cuenta: gasto() }).rol).toBe(rol);
  });
});
