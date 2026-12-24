import { expect } from 'vitest';
import type { ClienteApi, Respuesta } from './cliente-api.js';
import { comoPropietario } from './consultas-de-propietario.js';
import type { EntornoApi } from './entorno-api.js';

/** El navegador de soporte, con la empresa indicada como activa. */
export async function soporteEn(entorno: EntornoApi, empresaId: string): Promise<ClienteApi> {
  const cambio = await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  expect(cambio.estado, JSON.stringify(cambio.cuerpo)).toBeLessThan(300);
  return entorno.soporte;
}

/** Soporte recibió el rechazo de SOP-1, no otro error. */
export function esperarNoOpera(respuesta: Respuesta): void {
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(403);
  expect(respuesta.cuerpo.error.codigo).toBe('superacceso_no_opera');
}

/** Cuántas filas de la empresa tiene cada tabla. */
export async function filasDe(empresaId: string, ...tablas: string[]): Promise<number[]> {
  const cuentas: number[] = [];
  for (const tabla of tablas) {
    const [fila] = await comoPropietario<{ n: number }>(
      `select count(*)::int as n from ${tabla} where empresa_id = $1`,
      [empresaId],
    );
    cuentas.push(fila!.n);
  }
  return cuentas;
}
