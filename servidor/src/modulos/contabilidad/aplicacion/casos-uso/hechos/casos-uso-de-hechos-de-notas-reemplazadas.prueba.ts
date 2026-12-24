import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarBancosRecogidos,
  nota,
  type BancosRecogidos,
} from '../../../pruebas/escenario-de-bancos-recogidos.soporte.js';

/**
 * CT-ORI-h3: una nota de Q1,000 que la apertura traía, corregida al 10/02 (pasa al inicio) y después cambiada otra vez.
 * Al rearmar la apertura o regenerar un mes, la corrección vieja no revive lo que la nota ya no dice.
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

const anulada = (forma: 'sin_inverso' | 'con_inverso') =>
  e.evento('bancos.movimiento_anulado', { movimientoId: 'mov-1', forma, fecha: '2026-03-20' });

const eliminada = () =>
  e.evento('bancos.movimiento_eliminado', {
    ...{ movimientoId: 'mov-1', fechaOriginal: '2026-02-10', causa: 'eliminacion', transferenciaId: null },
  });

const pasarAFebrero = async () => {
  await e.avisar(e.evento('bancos.movimiento_registrado', nota(), ANTES));
  await e.armar();
  await e.avisar(corregida({}, EN_FEBRERO));
};

const fechas = () => e.vigentes().map(({ fecha }) => fecha);
const reversas = () => e.vigentes().filter(({ reversaDeId }) => reversaDeId !== null);

describe('rearmar la apertura con la nota ya pasada al inicio', () => {
  it('corregida otra vez: queda solo lo que dice la última', async () => {
    await pasarAFebrero();
    await e.avisar(corregida(EN_FEBRERO, A_1500, '2026-03-10T12:00:00Z'));

    await e.rearmar();

    expect(e.saldos()).toEqual({ banco: -150_000, transitoria: 0, gasto: 150_000 });
  });

  it('eliminada: la partida de febrero no revive', async () => {
    await pasarAFebrero();
    await e.avisar(eliminada());

    await e.rearmar();

    expect(e.vigentes()).toEqual([]);
  });

  it('anulada sin inverso: la partida de febrero no revive', async () => {
    await pasarAFebrero();
    await e.avisar(anulada('sin_inverso'));

    await e.rearmar();

    expect(e.vigentes()).toEqual([]);
  });

  it('devuelta a una fecha anterior al inicio: la apertura nueva la trae y no se cuenta dos veces', async () => {
    await pasarAFebrero();
    await e.avisar(corregida(EN_FEBRERO, {}, '2026-03-10T12:00:00Z'));

    await e.rearmar();

    expect(e.vigentes()).toEqual([]);
  });

  it('corregida con la carga reabierta y otra vez antes de armar: solo la última', async () => {
    await e.avisar(e.evento('bancos.movimiento_registrado', nota(), ANTES));
    await e.avisar(corregida({}, EN_FEBRERO, ANTES));
    await e.avisar(corregida(EN_FEBRERO, A_1500, ANTES));
    await e.armar();

    await e.reprocesar();

    expect(e.saldos()).toEqual({ banco: -150_000, transitoria: 0, gasto: 150_000 });
  });

  it('anulada con inverso: la partida de febrero y su reversa se rehacen juntas, sin reversa suelta', async () => {
    await pasarAFebrero();
    await e.avisar(anulada('con_inverso'));

    await e.rearmar();

    expect(fechas()).toEqual(['2026-02-10', '2026-03-20']);
    expect(reversas()).toHaveLength(1);
    expect(e.saldos()).toEqual({ banco: 0, transitoria: 0, gasto: 0 });
  });
});

/** Lo que hace regenerar un mes: anula sus partidas automáticas, deja pendientes sus hechos y reprocesa. */
const regenerarMarzo = async () => {
  for (const partida of e.partidasAutomaticas()) {
    const { hechoEventoId, estado, fecha } = partida.instantanea();
    if (estado !== 'contabilizada' || !fecha.startsWith('2026-03')) continue;
    partida.anular({ usuarioId: 'u', motivo: 'Regeneración', ahora: new Date() });
    const hecho = e.hechos.guardados.get(hechoEventoId!)!;
    e.hechos.guardados.set(hechoEventoId!, { ...hecho, estado: 'pendiente' });
  }
  await e.reprocesar();
};

describe('regenerar el mes de la contraria', () => {
  it('sin nada posterior: vuelve la contraria y la partida de febrero no se toca', async () => {
    await pasarAFebrero();

    await regenerarMarzo();

    expect(fechas()).toEqual(['2026-02-10', '2026-03-05']);
    expect(reversas()).toEqual([]);
    expect(e.saldos()).toEqual({ banco: 0, transitoria: -100_000, gasto: 100_000 });
  });

  it('con otra corrección en febrero: la contraria se queda y solo cuenta la nueva', async () => {
    await pasarAFebrero();
    await e.avisar(corregida(EN_FEBRERO, A_1500, '2026-03-10T12:00:00Z'));

    await regenerarMarzo();

    expect(e.saldos()).toEqual({ banco: -50_000, transitoria: -100_000, gasto: 150_000 });
  });

  it('con la nota eliminada después: vuelve la contraria y no la partida de febrero', async () => {
    await pasarAFebrero();
    await e.avisar(eliminada());

    await regenerarMarzo();

    expect(fechas()).toEqual(['2026-03-05']);
    expect(e.saldos()).toEqual({ banco: 100_000, transitoria: -100_000, gasto: 0 });
  });
});
