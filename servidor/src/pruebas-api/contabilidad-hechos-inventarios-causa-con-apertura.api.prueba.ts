/**
 * La causa del descarte cuando la contabilidad empieza después que la empresa (INV-5d): la compra que recogió la
 * apertura. Con la base real.
 */
import { describe, expect, it } from 'vitest';
import {
  cambioDe,
  descartar,
  hechoDeLaMarca,
  registradaSinInventarios,
} from './soporte/escenario-de-causa-del-descarte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { prepararHechosDeInventarios } from './soporte/escenario-de-hechos-de-inventarios.js';
import { cerrarLaCarga } from './soporte/escenario-de-puente-de-inventarios.js';

const entorno = usarEntornoApi();

describe('recogida por la apertura', () => {
  it('la línea que nunca pasó por el puente queda sin partida, con el motivo para revisarla', async () => {
    let lineaId = '';
    const h = await prepararHechosDeInventarios(entorno, 'causaapertura', {
      inicio: { fecha: '2026-07-01', caso: 'posterior' },
      antesDeIniciar: async (e) => {
        const emision = { fechaEmision: '2026-03-10', fechaRecepcion: '2026-03-10' };
        ({ lineaId } = await registradaSinInventarios({ e } as never, emision));
        await cerrarLaCarga(e);
      },
    });

    expect(
      await cambioDe(h, async () => {
        await descartar(h, lineaId, 'saldos_iniciales');
        // La compra, registrada antes de iniciar la contabilidad, se procesa primero y queda anterior al inicio.
        await h.propietario.post('/api/contabilidad/hechos/reprocesar', {});
      }),
    ).toEqual([0, 0, 0, 0]);

    expect(await hechoDeLaMarca(lineaId)).toEqual({
      estado: 'sin_partida',
      error_detalle: expect.stringContaining('no la tenga además como gasto'),
    });
  });
});
