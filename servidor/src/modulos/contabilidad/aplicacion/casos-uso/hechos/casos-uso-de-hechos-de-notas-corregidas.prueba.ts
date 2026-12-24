import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarBancosRecogidos,
  nota,
  type BancosRecogidos,
} from '../../../pruebas/escenario-de-bancos-recogidos.soporte.js';

import { BuscadorDelOrigen } from './buscador-del-origen.js';

/** CT-ORI-h3: corregir una nota de débito de Q1,000 que la apertura ya traía, medida siempre contra lo que ella trae. */

let e: BancosRecogidos;

beforeEach(async () => {
  e = await armarBancosRecogidos();
});

const ANTES = '2026-01-10T12:00:00Z';

const registrada = (cambios: Record<string, unknown> = {}) =>
  e.evento('bancos.movimiento_registrado', nota(cambios), ANTES);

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

const anulada = () =>
  e.evento('bancos.movimiento_anulado', { movimientoId: 'mov-1', forma: 'con_inverso', fecha: '2026-03-20' });

const recogida = async () => {
  await e.avisar(registrada());
  await e.armar();
};

const A_1200 = { montoCentavos: 120_000 };
const A_1500 = { montoCentavos: 150_000 };

describe('corregir después de armar', () => {
  it('una sola partida por la diferencia, con la fecha de la corrección', async () => {
    await recogida();

    await e.avisar(corregida({}, A_1200));

    expect(e.partidasAutomaticas().map((partida) => partida.fecha)).toEqual(['2026-03-05']);
    expect(e.saldos()).toEqual({ banco: -20_000, transitoria: 20_000, gasto: 0 });
  });
});

const vigentes = () =>
  e
    .partidasAutomaticas()
    .map((partida) => partida.instantanea())
    .filter(({ estado }) => estado === 'contabilizada');

const armarOtraVez = async () => {
  // Lo que hace el rearme: se anula lo de lo corregido y sus hechos se evalúan de nuevo con la hora nueva.
  for (const partida of e.partidasAutomaticas()) {
    const { hechoEventoId, estado } = partida.instantanea();
    if (estado !== 'contabilizada') continue;
    partida.anular({ usuarioId: 'u', motivo: 'rearme', ahora: new Date() });
    const hecho = e.hechos.guardados.get(hechoEventoId!)!;
    e.hechos.guardados.set(hechoEventoId!, { ...hecho, estado: 'pendiente' });
  }
  await e.armar('2026-04-01T12:00:00Z');
  await e.reprocesar();
};

describe('las demás filas de la nota corregida', () => {
  it('corregida antes de armar: la apertura ya la trae como quedó', async () => {
    await e.avisar(registrada());
    await e.avisar(corregida({}, A_1200, ANTES));
    await e.armar();
    await e.reprocesar();

    expect(vigentes()).toEqual([]);
  });

  it('corregida otra vez: el banco baja en total lo que dice la última', async () => {
    await recogida();

    await e.avisar(corregida({}, A_1200));
    await e.avisar(corregida(A_1200, A_1500, '2026-03-10T12:00:00Z'));

    expect(e.saldos()).toEqual({ banco: -50_000, transitoria: 50_000, gasto: 0 });
  });

  it('solo cambia la fecha y sigue antes del inicio: ninguna partida', async () => {
    await recogida();
    const cambio = corregida({}, { fecha: '2025-12-15' });

    await e.avisar(cambio);

    expect(vigentes()).toEqual([]);
    expect(e.hechos.guardados.get(cambio.id)?.estado).toBe('sin_partida');
  });

  it('la fecha pasa al inicio: la contraria con la fecha de la corrección y la nota nueva con la suya', async () => {
    await recogida();

    await e.avisar(corregida({}, { fecha: '2026-02-10' }));

    expect(vigentes().map(({ fecha, deLoRecogido }) => [fecha, deLoRecogido])).toEqual([
      ['2026-03-05', true],
      ['2026-02-10', false],
    ]);
    expect(e.saldos()).toEqual({ banco: 0, transitoria: -100_000, gasto: 100_000 });
  });

  it('pasada al inicio antes de armar: solo la nueva', async () => {
    await e.avisar(registrada());
    await e.avisar(corregida({}, { fecha: '2026-02-10' }, ANTES));
    await e.armar();
    await e.reprocesar();

    expect(e.saldos()).toEqual({ banco: -100_000, transitoria: 0, gasto: 100_000 });
  });

  it('corregida y luego anulada: el banco queda en cero', async () => {
    await recogida();
    await e.avisar(corregida({}, A_1200));

    await e.avisar(anulada());

    expect(e.saldos()).toEqual({ banco: 100_000, transitoria: -100_000, gasto: 0 });
  });

  it('corregida antes de armar y anulada después: se quita lo último', async () => {
    await e.avisar(registrada());
    await e.avisar(corregida({}, A_1200, ANTES));
    await e.armar();

    await e.avisar(anulada());

    expect(e.saldos()).toEqual({ banco: 120_000, transitoria: -120_000, gasto: 0 });
  });

  it('corregida después y rearmada: la apertura nueva ya la trae y anularla quita lo último', async () => {
    await recogida();
    await e.avisar(corregida({}, A_1200));
    await armarOtraVez();
    expect(vigentes()).toEqual([]);

    await e.avisar(
      e.evento(
        'bancos.movimiento_anulado',
        { movimientoId: 'mov-1', forma: 'con_inverso', fecha: '2026-04-05' },
        '2026-04-05T12:00:00Z',
      ),
    );

    expect(e.saldos()).toEqual({ banco: 120_000, transitoria: -120_000, gasto: 0 });
  });

  it('de la contabilidad en adelante, llevada antes del inicio sin armar y anulada después', async () => {
    await e.avisar(registrada({ fecha: '2026-01-10' }));
    await e.avisar(corregida({ fecha: '2026-01-10' }, {}, ANTES));
    await e.armar();
    await e.reprocesar();
    expect(vigentes()).toEqual([]);

    await e.avisar(anulada());

    expect(e.saldos()).toEqual({ banco: 100_000, transitoria: -100_000, gasto: 0 });
  });

  it('al regenerar el mes de la nota nueva no repite la contraria', async () => {
    await recogida();
    await e.avisar(corregida({}, { fecha: '2026-02-10' }));
    const nueva = e.partidasAutomaticas().find((partida) => partida.fecha === '2026-02-10')!;
    const eventoId = nueva.instantanea().hechoEventoId!;
    nueva.anular({ usuarioId: 'u', motivo: 'Regeneración', ahora: new Date() });
    e.hechos.guardados.set(eventoId, { ...e.hechos.guardados.get(eventoId)!, estado: 'pendiente' });

    await e.reprocesar();

    expect(vigentes().map(({ fecha }) => fecha)).toEqual(['2026-03-05', '2026-02-10']);
    expect(e.saldos()).toEqual({ banco: 0, transitoria: -100_000, gasto: 100_000 });
  });

  it('asignar a un ciclo el costo de una nota recogida y corregida la sigue tratando como de la apertura', async () => {
    await recogida();
    await e.avisar(corregida({}, A_1200));
    const origen = { modulo: 'bancos.movimientos', documentoId: 'mov-1' };
    const contexto = { fechaDeInicio: '2026-01-01', aperturaArmadaEn: new Date('2026-01-20T12:00:00Z') };
    const segun = {
      origen,
      cambioPrevio: { evento: 'bancos.movimiento_corregido', llave: 'movimientoId', valor: 'mov-1' },
    };
    const asignacion = e.evento('cultivos.costo_asignado', { movimientoId: 'mov-1' });
    e.pendientesDelRegistro(asignacion);

    const partidas = await new BuscadorDelOrigen(e.dependencias).partidas(segun as never, {
      evento: asignacion,
      contexto: contexto as never,
    });

    expect(partidas).toBeNull();
  });

  it('reclasificar la nota recogida y corregida sigue sin partida', async () => {
    await recogida();
    await e.avisar(corregida({}, A_1200));
    const concepto = (conceptoId: string) => ({ ...nota().conceptos[0]!, conceptoId, montoCentavos: 120_000 });
    const reclasificada = e.evento('bancos.movimiento_reclasificado', {
      ...{ movimientoId: 'mov-1', tipo: 'debito', fecha: '2026-03-06', conceptosAntes: [concepto('concepto-1')] },
      ...{ conceptosDespues: [concepto('concepto-2')], marcadoAntes: false, marcadoDespues: false, revertido: false },
    });

    await e.avisar(reclasificada);

    expect(e.hechos.guardados.get(reclasificada.id)?.estado).toBe('sin_partida');
  });
});
