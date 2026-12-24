import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { RUTA_DE_CARTERA } from './escenario-de-cobros.js';
import type { CuentaDePrueba } from './escenarios.js';

export const RUTA_DE_SALDOS_DE_CLIENTES = `${RUTA_DE_CARTERA}/saldos-iniciales`;
/** La fecha de inicio de las pruebas: lo cargado es anterior a ella. */
export const INICIO = '2026-01-01';

export const cargaDe = (cuenta: CuentaDePrueba) => `/api/empresas/${cuenta.empresaId}/carga-inicial`;

export async function fijarElInicio(cuenta: CuentaDePrueba, fechaDeInicio = INICIO): Promise<void> {
  const respuesta = await cuenta.propietario.put(cargaDe(cuenta), { fechaDeInicio });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
}

/** Un documento de saldo inicial de Q11,200 (factura del 15/11/2025) salvo lo que cambie. */
export const solicitudDeSaldo = (clienteId: string, cambios: Record<string, unknown> = {}) => ({
  clienteId,
  tipo: 'factura',
  serie: 'V',
  numero: '1',
  fechaEmision: '2025-11-15',
  total: '11200.00',
  saldoPendiente: '11200.00',
  ...cambios,
});

export const solicitudDeFavor = (clienteId: string, cambios: Record<string, unknown> = {}) => ({
  clienteId,
  tipo: 'saldo_a_favor',
  fechaEmision: '2025-11-15',
  saldoPendiente: '100.00',
  claseDelSaldoAFavor: 'cobro',
  anticipoDe: 'ninguno',
  ...cambios,
});

/** Carga un saldo inicial y devuelve su id. */
export async function cargarSaldo(quien: ClienteApi, solicitud: Record<string, unknown>): Promise<string> {
  const respuesta = await quien.post(RUTA_DE_SALDOS_DE_CLIENTES, solicitud);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo.id as string;
}
