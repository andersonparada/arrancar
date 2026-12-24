import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarBancosRecogidos,
  nota,
  type BancosRecogidos,
} from '../../../pruebas/escenario-de-bancos-recogidos.soporte.js';

/** CT-ORI-h3: anular o eliminar en Bancos lo que la apertura ya traía. */

let e: BancosRecogidos;

beforeEach(async () => {
  e = await armarBancosRecogidos();
});

const ANTES = '2026-01-10T12:00:00Z';

const anulado = (forma: 'sin_inverso' | 'con_inverso', fecha = '2026-03-05') =>
  e.evento('bancos.movimiento_anulado', { movimientoId: 'mov-1', forma, fecha });

const registrarYArmar = async () => {
  await e.avisar(e.evento('bancos.movimiento_registrado', nota(), ANTES));
  await e.armar();
};

describe('anular un movimiento que la apertura traía', () => {
  it.each(['sin_inverso', 'con_inverso'] as const)('%s: el banco sube y la transitoria lo recibe', async (forma) => {
    await registrarYArmar();

    await e.avisar(anulado(forma));

    expect(e.saldos()).toEqual({ banco: 100_000, transitoria: -100_000, gasto: 0 });
  });

  it('con inverso fechado antes del inicio (misma fecha) lleva su partida en el inicio', async () => {
    await registrarYArmar();

    await e.avisar(anulado('con_inverso', '2025-12-10'));

    expect(e.partidasAutomaticas().map((partida) => partida.fecha)).toEqual(['2026-01-01']);
  });

  it('eliminado: la misma partida', async () => {
    await registrarYArmar();

    await e.avisar(
      e.evento('bancos.movimiento_eliminado', {
        ...{ movimientoId: 'mov-1', fechaOriginal: '2025-12-10', causa: 'eliminacion', transferenciaId: null },
      }),
    );

    expect(e.saldos()).toEqual({ banco: 100_000, transitoria: -100_000, gasto: 0 });
  });

  it('sin inverso antes de armar no lleva partida', async () => {
    await e.avisar(e.evento('bancos.movimiento_registrado', nota(), ANTES));
    await e.avisar(
      e.evento(
        'bancos.movimiento_anulado',
        { movimientoId: 'mov-1', forma: 'sin_inverso', fecha: '2026-01-12' },
        ANTES,
      ),
    );
    await e.armar();
    await e.reprocesar();

    expect(e.partidasAutomaticas()).toEqual([]);
  });

  it('si Bancos no informó en la apertura queda para el contador', async () => {
    await e.avisar(e.evento('bancos.movimiento_registrado', nota(), ANTES));
    await e.armar('2026-01-20T12:00:00Z', []);
    const anulacion = anulado('con_inverso');

    await e.avisar(anulacion);

    expect(e.hechos.guardados.get(anulacion.id)).toMatchObject({
      estado: 'con_error',
      errorCodigo: 'anulacion_de_lo_recogido_por_revisar',
    });
    expect(e.partidasAutomaticas()).toEqual([]);
  });
});

describe('una transferencia que la apertura traía', () => {
  const pata = (cuentaBancariaId: string) => ({ cuentaBancariaId });
  const transferencia = () =>
    e.evento(
      'bancos.transferencia_registrada',
      {
        ...{ transferenciaId: 't-1', numero: 1, fecha: '2025-12-10', montoCentavos: 50_000 },
        origen: pata('banco-1'),
        destino: pata('banco-2'),
      },
      ANTES,
    );
  const eliminada = (movimientoId: string) =>
    e.evento('bancos.movimiento_eliminado', {
      ...{ movimientoId, fechaOriginal: '2025-12-10', causa: 'transferencia_eliminada', transferenciaId: 't-1' },
    });

  it('eliminada llega como dos eventos y deja exactamente una partida', async () => {
    await e.avisar(transferencia());
    await e.armar();

    await e.avisar(eliminada('mov-1'), eliminada('mov-2'));

    expect(e.partidasAutomaticas()).toHaveLength(1);
    expect(e.saldos()).toMatchObject({ banco: 50_000, transitoria: 0 });
  });

  it('anulada devuelve el dinero a la cuenta de origen', async () => {
    await e.avisar(transferencia());
    await e.armar();

    await e.avisar(
      e.evento('bancos.transferencia_anulada', { transferenciaId: 't-1', forma: 'con_inverso', fecha: '2026-03-05' }),
    );

    expect(e.partidasAutomaticas()).toHaveLength(1);
    expect(e.saldos()).toMatchObject({ banco: 50_000, transitoria: 0 });
  });
});

const posfechado = (cambios: Record<string, unknown> = {}) =>
  e.evento('bancos.cheque_posfechado_anulado', {
    ...{ movimientoId: 'ch-1', cuentaBancariaId: 'banco-1', forma: 'sin_inverso', fecha: '2026-03-05' },
    ...{ fechaOriginal: '2026-02-10', montoCentavos: 70_000 },
    ...cambios,
  });

describe('anular en Bancos un cheque de apertura que ya no es de ningún pago', () => {
  const pagoLigado = () =>
    e.evento(
      'cuentas-por-pagar.pago_registrado',
      {
        ...{ pagoId: 'p-1', numero: 1, proveedorId: 'prov-1', forma: 'cheque_de_apertura', fecha: '2026-02-10' },
        ...{ montoEnQuetzalesCentavos: 70_000, cuentaBancariaId: 'banco-1', movimientoId: 'ch-1', efecto: 'banco' },
      },
      '2026-02-11T12:00:00Z',
    );
  const desligado = () =>
    e.evento(
      'cuentas-por-pagar.pago_anulado',
      { pagoId: 'p-1', efecto: 'banco', anulacionEnBancos: null, fecha: '2026-02-10' },
      '2026-02-20T12:00:00Z',
    );

  it('desligado: debe el banco contra la transitoria y el banco queda sin el cheque', async () => {
    await e.armar('2026-01-20T12:00:00Z', ['bancos', 'cuentas-por-pagar']);
    await e.avisar(pagoLigado());
    await e.avisar(desligado());

    await e.avisar(posfechado());

    expect(e.saldos().banco).toBe(0);
  });

  it('que nunca se ligó y es de la contabilidad en adelante no lleva partida', async () => {
    await e.armar();
    const anulacion = posfechado();

    await e.avisar(anulacion);

    expect(e.hechos.guardados.get(anulacion.id)?.estado).toBe('sin_partida');
    expect(e.partidasAutomaticas()).toEqual([]);
  });

  it('anterior al inicio contable lo trae la apertura: se asienta, y al armar otra vez se deshace', async () => {
    await e.armar();

    await e.avisar(posfechado({ fechaOriginal: '2025-12-28' }));

    expect(e.saldos()).toMatchObject({ banco: 70_000, transitoria: -70_000 });
  });
});

describe('un posfechado anulado antes de su propia fecha', () => {
  const FECHA_DEL_CHEQUE = '2026-04-10';
  const pago = (nombre: string, datos: object, ocurrido: string) =>
    e.evento(`cuentas-por-pagar.${nombre}`, { pagoId: 'p-1', efecto: 'banco', ...datos }, ocurrido);

  const ligarYDesligar = async () => {
    await e.armar('2026-01-20T12:00:00Z', ['bancos', 'cuentas-por-pagar']);
    await e.avisar(
      pago(
        'pago_registrado',
        {
          ...{ numero: 1, proveedorId: 'prov-1', forma: 'cheque_de_apertura', fecha: FECHA_DEL_CHEQUE },
          ...{ montoEnQuetzalesCentavos: 70_000, cuentaBancariaId: 'banco-1', movimientoId: 'ch-1' },
        },
        '2026-02-11T12:00:00Z',
      ),
    );
    await e.avisar(pago('pago_anulado', { anulacionEnBancos: null, fecha: FECHA_DEL_CHEQUE }, '2026-02-20T12:00:00Z'));
  };

  const cortes = ['2026-02-28', '2026-03-31', '2026-04-30'];
  const bancoYTransitoria = () => cortes.map((corte) => [e.saldos(corte).banco, e.saldos(corte).transitoria]);

  it('sin inverso: la devolución lleva la fecha del cheque y ningún corte queda con el banco de más', async () => {
    await ligarYDesligar();

    await e.avisar(posfechado({ fechaOriginal: FECHA_DEL_CHEQUE }));

    expect(e.vigentes().at(-1)?.fecha).toBe(FECHA_DEL_CHEQUE);
    expect(bancoYTransitoria()).toEqual([
      [0, 0],
      [0, 0],
      [0, 0],
    ]);
  });

  it('con inverso: manda la fecha del inverso, como cuenta Bancos', async () => {
    await ligarYDesligar();

    await e.avisar(posfechado({ fechaOriginal: FECHA_DEL_CHEQUE, forma: 'con_inverso', fecha: '2026-03-05' }));

    expect(e.vigentes().at(-1)?.fecha).toBe('2026-03-05');
  });
});
