import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarBancosRecogidos,
  nota,
  type BancosRecogidos,
} from '../../../pruebas/escenario-de-bancos-recogidos.soporte.js';

/**
 * CT-ORI-h3: una corrección que solo cambia la referencia de la nota no asienta nada, así que tampoco reemplaza a la
 * anterior: al rearmar, regenerar o reprocesar, la partida de la nota sigue siendo la de la anterior.
 */

let e: BancosRecogidos;

beforeEach(async () => {
  e = await armarBancosRecogidos();
});

const ANTES = '2026-01-10T12:00:00Z';
const EN_FEBRERO = { fecha: '2026-02-10' };
const A_1500 = { ...EN_FEBRERO, montoCentavos: 150_000 };

const corregida = (
  antes: Record<string, unknown>,
  despues: Record<string, unknown>,
  ocurrido = '2026-03-05T12:00:00Z',
) =>
  e.evento(
    'bancos.movimiento_corregido',
    { movimientoId: 'mov-1', antes: nota(antes), despues: nota(despues) },
    ocurrido,
  );

/** La corrección posterior que no toca nada contable. */
const otraReferencia = (como: Record<string, unknown>) =>
  corregida(como, { ...como, numero: 6 }, '2026-03-10T12:00:00Z');

/** Una nota de febrero que no tiene que ver con la apertura. */
const registrarEnFebrero = async () => {
  await e.armar();
  await e.avisar(e.evento('bancos.movimiento_registrado', nota(EN_FEBRERO), '2026-02-10T12:00:00Z'));
};

const recogida = async () => {
  await e.avisar(e.evento('bancos.movimiento_registrado', nota(), ANTES));
  await e.armar();
};

/** Lo que hace regenerar un mes: anula sus partidas automáticas, deja pendientes sus hechos y reprocesa. */
const regenerar = async (mes: string) => {
  for (const partida of e.partidasAutomaticas()) {
    const { hechoEventoId, estado, fecha } = partida.instantanea();
    if (estado !== 'contabilizada' || !fecha.startsWith(mes)) continue;
    partida.anular({ usuarioId: 'u', motivo: 'Regeneración', ahora: new Date() });
    const hecho = e.hechos.guardados.get(hechoEventoId!)!;
    e.hechos.guardados.set(hechoEventoId!, { ...hecho, estado: 'pendiente' });
  }
  await e.reprocesar();
};

describe('corregida y después solo con otra referencia', () => {
  it('al regenerar el mes de una nota común, vuelve la partida corregida', async () => {
    await registrarEnFebrero();
    await e.avisar(corregida(EN_FEBRERO, A_1500));
    await e.avisar(otraReferencia(A_1500));

    await regenerar('2026-02');

    expect(e.saldos()).toEqual({ banco: -150_000, transitoria: 0, gasto: 150_000 });
  });

  it('al reprocesar la corrección que estaba con error, asienta su monto', async () => {
    await registrarEnFebrero();
    e.enlaces.quitar('concepto_bancario', 'concepto-1');
    const cambio = corregida(EN_FEBRERO, A_1500);
    await e.avisar(cambio);
    await e.avisar(otraReferencia(A_1500));
    expect(e.hechos.guardados.get(cambio.id)?.estado).toBe('con_error');
    e.enlaces.enlazar('concepto_bancario', e.cuentasDeHechos.gasto.id, 'concepto-1');

    await e.reprocesar();

    expect(e.saldos()).toEqual({ banco: -150_000, transitoria: 0, gasto: 150_000 });
  });

  it('al rearmar la apertura, la nota pasada a febrero conserva su partida', async () => {
    await recogida();
    await e.avisar(corregida({}, EN_FEBRERO));
    await e.avisar(otraReferencia(EN_FEBRERO));

    await e.rearmar();

    expect(e.saldos()).toEqual({ banco: -100_000, transitoria: 0, gasto: 100_000 });
  });

  it('al regenerar el mes de la diferencia, la diferencia vuelve', async () => {
    const a1200 = { montoCentavos: 120_000 };
    await recogida();
    await e.avisar(corregida({}, a1200));
    await e.avisar(otraReferencia(a1200));

    await regenerar('2026-03');

    expect(e.saldos()).toEqual({ banco: -20_000, transitoria: 20_000, gasto: 0 });
  });
});
