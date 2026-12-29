/**
 * CT-ORI-r1: anular lo de Inventarios que recogió la apertura. La partida contraria deja el inventario como el kardex, el
 * gasto de enero no toca el resultado de este año y armar otra vez no cambia saldos.
 */
import { describe, expect, it } from 'vitest';
import { armarOtraVez, exigir } from './soporte/apertura-de-inventarios.js';
import { diferenciasDeCadaMes, partidasDelOrigen } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { deMes } from './soporte/escenario-de-cierre-mensual.js';
import type { EscenarioDeHechosDeInventarios } from './soporte/escenario-de-hechos-de-inventarios.js';
import {
  anularEnMarzo,
  conLoDeEnero,
  entradaDeEnero,
  INICIO_EN_FEBRERO,
  salidaDeEnero,
} from './soporte/lo-recogido-de-inventarios.js';
import { enElInstante } from './soporte/reloj.js';

const entorno = usarEntornoApi();

const saldos = (h: EscenarioDeHechosDeInventarios) => Promise.all([h.saldo('inventario'), h.saldo('apertura')]);

/** Q10,000 de entrada y Q1,000 de salida, ambas en enero. */
async function conUnaSalidaDeEnero(usuario: string) {
  let salidaId = '';
  const h = await conLoDeEnero(entorno, usuario, {
    enero: async (e) => {
      await entradaDeEnero(e, { cantidad: '100', costoTotal: '10000.00' });
      salidaId = await salidaDeEnero(e, '10');
    },
  });
  return { h, salidaId };
}

describe('anular una salida que recogió la apertura', () => {
  it('vuelve al inventario contra la transitoria, el cierre explica febrero y rearmada queda sin partida', async () => {
    const { h, salidaId } = await conUnaSalidaDeEnero('salidarecogida');
    expect(await saldos(h)).toEqual([900_000, 0]);

    await anularEnMarzo(h, `salidas/${salidaId}`);

    expect(await saldos(h)).toEqual([1_000_000, -100_000]);
    expect(await h.hechosConError()).toEqual([]);
    const diferencias = await diferenciasDeCadaMes(h.propietario, INICIO_EN_FEBRERO);
    expect(diferencias).toHaveLength(1);
    expect(diferencias[0]).toContain('2026-02-28');
    const febrero = exigir(await h.propietario.post(`${deMes(2, 2026)}/revision`));
    const mensajes = (febrero.hallazgos as { mensaje: string }[]).map(({ mensaje }) => mensaje).join(' ');
    expect(mensajes).toContain('La explica lo anterior al inicio que se corrigió después');
    expect(mensajes).not.toContain('Falta explicar');

    for (let vez = 0; vez < 2; vez += 1) {
      await armarOtraVez(h);
      expect(await saldos(h)).toEqual([1_000_000, 0]);
      expect(await partidasDelOrigen('inventarios.documentos', salidaId)).toBe(0);
      expect(await diferenciasDeCadaMes(h.propietario, INICIO_EN_FEBRERO)).toEqual([]);
    }
  });

  it('anulada antes de armar: la apertura ya no la trae y no lleva partida', async () => {
    let salidaId = '';
    const h = await conLoDeEnero(entorno, 'salidaantes', {
      enero: async (e) => {
        await entradaDeEnero(e, { cantidad: '100', costoTotal: '10000.00' });
        salidaId = await salidaDeEnero(e, '10');
      },
      antesDeArmar: (antes) =>
        enElInstante('2026-02-03T18:00:00Z', async () => {
          exigir(await antes.propietario.post(`/api/inventarios/salidas/${salidaId}/anular`, { motivo: 'Mal' }));
        }),
    });

    expect(await saldos(h)).toEqual([1_000_000, 0]);
    expect(await partidasDelOrigen('inventarios.documentos', salidaId)).toBe(0);
    expect(await h.hechosConError()).toEqual([]);
  });
});

describe('anular una entrada de la que ya se había sacado', () => {
  it('el mayor queda como el kardex, y anular también la salida lo devuelve entero', async () => {
    let cara = '';
    let salidaId = '';
    const h = await conLoDeEnero(entorno, 'entradarecosteada', {
      enero: async (e) => {
        await entradaDeEnero(e, { cantidad: '10', costoTotal: '1000.00', dia: '02' });
        cara = await entradaDeEnero(e, { cantidad: '10', costoTotal: '1200.00', dia: '03' });
        salidaId = await salidaDeEnero(e, '5');
      },
    });
    expect(await h.saldo('inventario')).toBe(165_000);

    await anularEnMarzo(h, `entradas/${cara}`);

    expect(await h.saldo('inventario')).toBe(50_000);
    expect(await h.hechosConError()).toEqual([]);

    await anularEnMarzo(h, `salidas/${salidaId}`);

    expect(await h.saldo('inventario')).toBe(100_000);
    expect((await diferenciasDeCadaMes(h.propietario, '2026-03-01')).join()).toBe('');
  });
});
