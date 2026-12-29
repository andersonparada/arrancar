import { expect } from 'vitest';
import type { ClienteApi } from './cliente-api.js';
import { RUTA_DE_PARTIDAS, cuerpoDePartida, type EmpresaConCuentas } from './escenario-de-partidas-api.js';

export const RUTA_DE_PERIODOS = '/api/contabilidad/periodos';

export const deMes = (mes: number, ejercicio = 2026) => `${RUTA_DE_PERIODOS}/${ejercicio}/${mes}`;

/** Escribe una partida de Q100.00 con la fecha dada y la contabiliza; devuelve su ficha. */
export async function contabilizarEn(empresa: EmpresaConCuentas, fecha: string, cambios = {}) {
  const { propietario } = empresa.cuenta;
  const creada = await propietario.post(RUTA_DE_PARTIDAS, cuerpoDePartida(empresa, { fecha, ...cambios }));
  expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
  const hecha = await propietario.post(`${RUTA_DE_PARTIDAS}/${creada.cuerpo.id}/contabilizar`, {});
  expect(hecha.estado, JSON.stringify(hecha.cuerpo)).toBe(200);
  return hecha.cuerpo;
}

/** La revisión del mes, con su huella. */
export async function revisar(cliente: ClienteApi, mes: number, ejercicio?: number) {
  const revision = await cliente.post(`${deMes(mes, ejercicio)}/revision`);
  expect(revision.estado, JSON.stringify(revision.cuerpo)).toBe(200);
  return revision.cuerpo;
}

/** Revisa y cierra el mes con la huella que vio; devuelve la respuesta del cierre. */
export async function cerrarMes(cliente: ClienteApi, mes: number, cuerpo: Record<string, unknown> = {}) {
  const revision = await revisar(cliente, mes);
  return cliente.post(`${deMes(mes)}/cerrar`, { huella: revision.huella, ...cuerpo });
}

export const reabrirMes = (cliente: ClienteApi, mes: number, motivo = 'Falta una partida del mes') =>
  cliente.post(`${deMes(mes)}/reabrir`, { motivo });
