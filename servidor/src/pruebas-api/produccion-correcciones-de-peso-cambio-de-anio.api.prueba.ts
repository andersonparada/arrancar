/**
 * D2 y el cambio de año (J9 y J12): el lote de diciembre se corrige en enero con su fecha mientras diciembre siga abierto;
 * cerrado diciembre, ya no, y lo decide el contador.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierres.js';
import {
  CORRECCIONES,
  aprobarCorreccion,
  correccionPedida,
  cortadorDe,
  fichaDeCorreccion,
  pedirCorreccion,
  sacarAGasto,
} from './soporte/escenario-de-correcciones-de-peso.js';
import { anotar } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  comprarBase,
  loteDeVarios,
  prepararDespiece,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import { prepararProduccion, type EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';

// La aplicación vive en los primeros días de enero de 2027, sea cual sea el día en que se corra.
vi.useFakeTimers({ toFake: ['Date'], now: new Date('2027-01-03T18:00:00Z') });

const entorno = usarEntornoApi();

let e: EscenarioDeProduccion;
let d: Despiece;
let cortador: ClienteApi;

const dueno = () => e.cuenta.propietario;

async function loteDeDiciembre() {
  await comprarBase(e, d);
  const orden = (await anotar(cortador, loteDeVarios(e, d, { cambios: { fecha: '2026-12-28' } }))).orden;
  await sacarAGasto(e, { articuloId: d.ids.lomos!, cantidad: '5' });
  return orden as { id: string };
}

const cerrarHasta = async (ultimo: number) => {
  // La primera compra es de marzo: antes no hay nada que cerrar.
  for (let mes = 3; mes <= ultimo; mes += 1) {
    const periodo = `2026-${String(mes).padStart(2, '0')}-01`;
    const cerrado = await cerrarMes(dueno(), periodo, { confirmarAvisos: true });
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBeLessThan(300);
  }
};

beforeAll(async () => {
  e = await prepararProduccion(entorno, 'pesoanio');
  d = await prepararDespiece(e, { salen: CANAL, normal: null });
  cortador = await cortadorDe(entorno, e);
}, 120_000);

describe('un lote de diciembre corregido en enero', () => {
  it('con diciembre abierto lleva la fecha del lote y avisa del corte del 31 de diciembre', async () => {
    const orden = await loteDeDiciembre();
    const id = await correccionPedida(cortador, orden.id, { [d.ids.lomos!]: '40' });
    const { avisos } = await fichaDeCorreccion(dueno(), id);
    expect(avisos.map((a: { codigo: string }) => a.codigo)).toContain('corte_semestral');

    expect((await aprobarCorreccion(dueno(), id)).fechaDeAplicacion).toBe('2026-12-28');
  });

  it('una pendiente no deja cerrar diciembre; cerrado, ya no se pide', async () => {
    const orden = await loteDeDiciembre();
    const id = await correccionPedida(cortador, orden.id, { [d.ids.lomos!]: '40' });
    await cerrarHasta(11);
    const bloqueado = await cerrarMes(dueno(), '2026-12-01', { confirmarAvisos: true });
    expect(bloqueado.estado).toBe(422);
    expect(JSON.stringify(bloqueado.cuerpo)).toContain('orrecci');

    await dueno().post(`${CORRECCIONES}/${id}/rechazar`, { motivo: 'Lo verá el contador' });
    const cerrado = await cerrarMes(dueno(), '2026-12-01', { confirmarAvisos: true });
    expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBeLessThan(300);

    const tarde = await pedirCorreccion(cortador, orden.id, { [d.ids.lomos!]: '40' });
    expect([tarde.estado, tarde.cuerpo.error.codigo]).toEqual([422, 'lote_no_se_puede_corregir']);
    expect(tarde.cuerpo.error.mensaje).toContain('Su contador');
  });
});
