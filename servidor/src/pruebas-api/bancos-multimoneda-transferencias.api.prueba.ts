/**
 * MM-B2: transferencias entre cuentas de distinta moneda: las dos patas, el diferencial y el inverso (diseño de Multimoneda §7.2 puntos 4 y 5).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { inversosDe } from './soporte/escenarios-de-bancos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { BancosEnDolares, HOY } from './soporte/bancos-en-dolares.js';

const entorno = usarEntornoApi();
let e: BancosEnDolares;

beforeAll(async () => {
  e = await BancosEnDolares.preparar(entorno, 'bmmt');
});

afterAll(() => e?.limpiar());

describe('transferencias entre monedas', () => {
  const transferir = (origen: string, destino: string, cambios: Record<string, unknown> = {}) =>
    e.propietario.post('/api/bancos/transferencias', {
      cuentaOrigenId: origen,
      cuentaDestinoId: destino,
      fecha: HOY,
      monto: '100.00',
      referencia: null,
      observaciones: null,
      ...cambios,
    });

  it('de dólares a quetzales guarda las dos patas y el diferencial de la conversión', async () => {
    const dolares = await e.cuentaConDolares();
    const quetzales = await e.cuentaEn('GTQ');

    const respuesta = await transferir(dolares.id, quetzales.id, { montoDestino: '760.00' });

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(respuesta.cuerpo).toMatchObject({
      monedaOrigen: 'USD',
      monedaDestino: 'GTQ',
      monto: '100.00',
      montoDestino: '760.00',
      diferencialEnQuetzales: '10.00',
    });
    expect(await e.movimientoDe(respuesta.cuerpo.movimientoOrigenId)).toMatchObject({
      moneda: 'USD',
      montoEnQuetzales: '750.00',
    });
    expect(await e.movimientoDe(respuesta.cuerpo.movimientoDestinoId)).toMatchObject({
      moneda: 'GTQ',
      monto: '760.00',
    });
    expect((await e.cuentaDe(dolares.id)).saldo).toBe('900.00');
    expect((await e.cuentaDe(quetzales.id)).saldo).toBe('760.00');
  });

  it('exige lo que entró y pide confirmar si se aleja más del 2 % de la referencia', async () => {
    const dolares = await e.cuentaConDolares();
    const quetzales = await e.cuentaEn('GTQ');

    const sinDestino = await transferir(dolares.id, quetzales.id);
    expect(sinDestino.estado).toBe(400);
    expect(sinDestino.cuerpo.error.codigo).toBe('monto_destino_obligatorio');

    const lejos = { montoDestino: '700.00' };
    const sinConfirmar = await transferir(dolares.id, quetzales.id, lejos);
    expect(sinConfirmar.estado).toBe(422);
    expect(sinConfirmar.cuerpo.error.codigo).toBe('tipo_real_distinto_de_la_referencia');
    const confirmada = await transferir(dolares.id, quetzales.id, { ...lejos, confirmarDiferencia: true });
    expect(confirmada.estado, JSON.stringify(confirmada.cuerpo)).toBe(201);
    expect(confirmada.cuerpo.diferencialEnQuetzales).toBe('-50.00');
  });

  it('anularla anula sus dos patas con los equivalentes que tenían', async () => {
    const dolares = await e.cuentaConDolares();
    const quetzales = await e.cuentaEn('GTQ');
    const registrada = await transferir(dolares.id, quetzales.id, { montoDestino: '760.00' });

    const anulada = await e.propietario.post(`/api/bancos/transferencias/${registrada.cuerpo.id}/anular`, {
      motivo: 'Error de captura',
    });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
    const inversos = [
      ...(await inversosDe(e.propietario, dolares.id)),
      ...(await inversosDe(e.propietario, quetzales.id)),
    ];
    expect(inversos).toHaveLength(2);
    expect(inversos.map((n) => n.montoEnQuetzales).sort()).toEqual(['750.00', '760.00']);
    expect(inversos.map((n) => n.moneda).sort()).toEqual(['GTQ', 'USD']);
  });
});
