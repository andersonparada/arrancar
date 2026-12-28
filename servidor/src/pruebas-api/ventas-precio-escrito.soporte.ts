import { expect } from 'vitest';
import type { EscenarioConDescarga } from './ventas-con-descarga.soporte.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { enlazar, prepararCuentas } from './soporte/escenario-de-hechos-de-inventarios.js';
import { P } from './ventas-y-cobros.soporte.js';

export type CuentasDeLaVenta = Record<'caja' | 'ventas', string>;

/** Contabilidad iniciada con los dos enlaces que una venta de contado necesita. */
export async function iniciarContabilidad(e: EscenarioConDescarga): Promise<CuentasDeLaVenta> {
  const { propietario } = e.cuenta;
  await fijarElInicioDeLaEmpresa(e.cuenta, `${HOY.slice(0, 4)}-01-01`);
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: `${HOY.slice(0, 4)}-01-01`, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const base = await prepararCuentas(propietario);
  const caja = await crearCuentaDeDetalle(propietario, { codigo: '1.8', nombre: 'Caja' });
  await enlazar(propietario, 'caja_de_ventas', { cuentaId: caja });
  await enlazar(propietario, 'ingresos_por_ventas', { cuentaId: base.ingresos });
  return { caja, ventas: base.ingresos };
}

export async function saldosDe(e: EscenarioConDescarga, cuentas: CuentasDeLaVenta) {
  await e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
  return { caja: await saldoDeLaCuenta(cuentas.caja), ventas: await saldoDeLaCuenta(cuentas.ventas) };
}

export const lineasGuardadas = (ventaId: string) =>
  comoPropietario<{
    precio_unitario: string;
    precio_de_referencia: string | null;
    rebaja_autorizada_por: string | null;
  }>(
    `select precio_unitario, precio_de_referencia, rebaja_autorizada_por
       from cuentas_por_cobrar.lineas_de_venta where venta_id = $1 order by orden`,
    [ventaId],
  );

/** Fija los topes de descuento de la empresa; lo demás queda como de fábrica. */
export const controles = (e: EscenarioConDescarga, topeSinPermiso: number, topeMaximo: number) =>
  e.cuenta.propietario.put(`/api/${P}/controles`, {
    motivo: 'Prueba',
    topeDeDescuentoSinPermiso: topeSinPermiso,
    topeMaximoDeDescuento: topeMaximo,
    topeDeGasto: '0.00',
    topeDeCobroDirecto: '0.00',
    minutosDeBloqueo: 5,
    sinExistencia: 'descarga_pendiente',
    loteVencido: 'bloquear',
    alExcederElLimiteDeCredito: 'pedir_permiso',
    arqueoCiego: 'segun_usuarios',
    toleranciaDeCierre: '0.00',
  });
