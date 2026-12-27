/**
 * CT-ORI-r1: un deterioro de enero entra en la apertura con su estimación. Anularlo en marzo la quita contra la
 * transitoria; anulado antes de armar, no lleva partida.
 */
import { describe, expect, it } from 'vitest';
import { exigir } from './soporte/apertura-de-inventarios.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { EscenarioDeRecepciones } from './soporte/escenario-de-recepciones.js';
import { anularEnMarzo, conLoDeEnero, entradaDeEnero } from './soporte/lo-recogido-de-inventarios.js';
import { enElInstante } from './soporte/reloj.js';

const entorno = usarEntornoApi();

/** Diez unidades a Q100 que valen Q20: Q800 de estimación. */
async function deterioroDeEnero(e: EscenarioDeRecepciones): Promise<string> {
  await entradaDeEnero(e, { cantidad: '10', costoTotal: '1000.00' });
  const deterioro = await e.cuenta.propietario.post('/api/inventarios/deterioros', {
    ...{ articuloId: e.articuloId, fecha: '2026-01-31', cantidadEvaluada: '10' },
    ...{ valorNetoRealizableUnitario: '20.000000', monto: null, clase: null, motivo: 'Producto dañado' },
  });
  return exigir(deterioro).id;
}

describe('anular un deterioro que recogió la apertura', () => {
  it('la estimación vuelve a cero contra la transitoria y el inventario no se mueve', async () => {
    let id = '';
    const h = await conLoDeEnero(entorno, 'deteriororecogido', {
      enero: async (e) => (id = await deterioroDeEnero(e)),
    });
    expect(await h.saldo('estimacion')).toBe(-80_000);

    await anularEnMarzo(h, `deterioros/${id}`);

    expect(await h.saldo('estimacion')).toBe(0);
    expect(await h.saldo('apertura')).toBe(-80_000);
    expect(await h.saldo('inventario')).toBe(100_000);
    expect(await h.saldo('deterioro')).toBe(0);
    expect(await h.hechosConError()).toEqual([]);
  });

  it('anulado antes de armar: la apertura ya no lo trae', async () => {
    let id = '';
    const h = await conLoDeEnero(entorno, 'deterioroantes', {
      enero: async (e) => (id = await deterioroDeEnero(e)),
      antesDeArmar: ({ propietario }) =>
        enElInstante('2026-02-03T18:00:00Z', async () => {
          exigir(await propietario.post(`/api/inventarios/deterioros/${id}/anular`, { motivo: 'Error' }));
        }),
    });

    expect(await h.saldo('estimacion')).toBe(0);
    expect(await h.saldo('apertura')).toBe(0);
    expect(await h.hechosConError()).toEqual([]);
  });
});
