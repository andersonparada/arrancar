/** FEL-C18A: a quien no certifica desde aquí no le cambia nada. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { HOY } from './soporte/escenario-de-documentos.js';
import type { EscenarioConFactura } from './ventas-con-factura.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

export async function exigirQueNadaCambie(e: EscenarioConFactura, venta: { id: string }): Promise<void> {
  const periodo = HOY.slice(0, 7);
  const libro = await e.cuenta.propietario.get(`/api/libro-de-ventas/libro/${periodo}`);
  expect(libro.cuerpo.deOtroMes, JSON.stringify(libro.cuerpo)).toEqual([]);
  const cuadre = await e.cuenta.propietario.get(`/api/libro-de-ventas/cuadre/${periodo}`);
  expect(cuadre.cuerpo.deOtroMes).toEqual([]);
  const externa = await e.cuenta.propietario.post(`${VENTAS}/${venta.id}/sustituta-externa`, {
    ...{ serie: 'X', numero: '1', autorizacion: randomUUID(), fechaDeEmision: HOY },
  });
  expect(externa.estado).toBeGreaterThanOrEqual(400);
}
