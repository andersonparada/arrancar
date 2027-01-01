import { expect } from 'vitest';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './contabilidad-de-modulos.js';
import type { CuentaDePrueba } from './escenarios.js';

/**
 * El 1 de enero del año del reloj al llamar, no al cargar el módulo: las pruebas que recorren un diciembre con un reloj de
 * mentira deben empezar la contabilidad en ese año y no en el de la máquina.
 */
const primeroDeEnero = (): string =>
  `${new Date().toLocaleDateString('sv', { timeZone: 'America/Guatemala' }).slice(0, 4)}-01-01`;

/** Los roles de Ventas y cobros que se enlazan; los de ingresos son cuentas acreedoras de resultados. */
export type RolDeVentas =
  | 'clientes'
  | 'anticipos_de_clientes'
  | 'ingresos_por_ventas'
  | 'valores_por_depositar'
  | 'caja_de_ventas'
  | 'iva_retenido_por_acreditar'
  | 'iva_debito_fiscal'
  | 'iva_pendiente_de_documentar'
  | 'devoluciones_por_regularizar'
  | 'faltantes_de_caja'
  | 'sobrantes_de_caja'
  | 'puente_de_apertura'
  | 'salidas_por_clasificar'
  | 'gastos_del_dinero_guardado'
  | 'retiros_del_propietario'
  | 'aportes_del_propietario'
  | 'cuenta_bancaria'
  | 'concepto_bancario'
  | 'efectivo_para_pagos'
  | 'proveedores';

const DE_INGRESOS: readonly RolDeVentas[] = ['ingresos_por_ventas', 'concepto_bancario'];

/** Los que solo admiten ciertos rubros. */
const DE_CAPITAL: readonly RolDeVentas[] = ['retiros_del_propietario'];

/** Empieza la contabilidad (el primer día del año, o en `desde`) y enlaza cada rol pedido a una cuenta propia. */
export async function iniciarContabilidadDeVentas<Rol extends RolDeVentas>(
  cuenta: CuentaDePrueba,
  roles: ReadonlyArray<readonly [Rol, string | null]>,
  fecha: string = primeroDeEnero(),
): Promise<Record<Rol, string>> {
  const { propietario } = cuenta;
  await fijarElInicioDeLaEmpresa(cuenta, fecha);
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const raiz = { esDeDetalle: false, naturaleza: 'deudora' };
  await propietario.post('/api/contabilidad/cuentas', { codigo: '1', nombre: 'Balance', ...raiz, tipo: 'balance' });
  await propietario.post('/api/contabilidad/cuentas', {
    codigo: '6',
    nombre: 'Resultados',
    ...raiz,
    tipo: 'resultados',
  });
  const cuentas = {} as Record<Rol, string>;
  for (const [indice, [rol, llave]] of roles.entries()) {
    const resultados = DE_INGRESOS.includes(rol);
    cuentas[rol] = await crearCuentaDeDetalle(propietario, {
      ...{ codigo: `${resultados ? 6 : 1}.${indice + 1}`, nombre: rol, resultados },
      naturaleza: resultados ? 'acreedora' : 'deudora',
      ...(DE_CAPITAL.includes(rol) && { rubro: 'capital' as const }),
    });
    const enlace = await propietario.put(`/api/contabilidad/enlaces/${rol}`, { llave, cuentaId: cuentas[rol] });
    expect(enlace.estado, `${rol}: ${JSON.stringify(enlace.cuerpo)}`).toBe(200);
  }
  return cuentas;
}
