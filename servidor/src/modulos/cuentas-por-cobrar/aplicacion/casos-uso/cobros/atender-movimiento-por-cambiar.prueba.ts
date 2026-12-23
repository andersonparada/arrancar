import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CobroDeUnMovimiento, RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { RepositorioDeDepositosDeEfectivo } from '../../puertos/puertos-de-depositos.js';
import { AtenderMovimientoPorCambiar } from './atender-movimiento-por-cambiar.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const MOVIMIENTO = crypto.randomUUID();

interface LoCitado {
  depositos?: Array<{ id: string; estado: 'vigente' | 'anulado' }>;
  depositosDeCaja?: number[];
  devoluciones?: Array<{ estado: 'vigente' | 'anulado' }>;
}

function casoCon(cobrosDelMovimiento: CobroDeUnMovimiento[], citado: LoCitado = {}) {
  const cobros = { delMovimiento: async () => cobrosDelMovimiento } as unknown as RepositorioDeCobros;
  const depositos = {
    delMovimiento: async () => citado.depositos ?? [],
  } as unknown as RepositorioDeDepositosDeEfectivo;
  const depositosDeCaja = { depositosQueLoUsan: async () => citado.depositosDeCaja ?? [] };
  const devoluciones = { delMovimiento: async () => citado.devoluciones ?? [] };
  const guardia = guardiaDePrueba();
  return new AtenderMovimientoPorCambiar({ guardia, cobros, depositos, depositosDeCaja, devoluciones });
}
const cobro = (estado: CobroDeUnMovimiento['estado']): CobroDeUnMovimiento => ({
  id: crypto.randomUUID(),
  numeroImpreso: 'RC-000001',
  estado,
});

describe('aviso de Bancos sobre la nota de un cobro', () => {
  it.each(['anular', 'eliminar', 'corregir', 'reclasificar', 'desmarcar', 'blanquear'] as const)(
    'con un cobro vigente rechaza %s',
    async (cambio) => {
      const caso = casoCon([cobro('vigente')]);
      await expect(caso.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio })).rejects.toMatchObject({
        codigo: 'movimiento_de_un_cobro',
      });
    },
  );

  it.each(['anular', 'eliminar', 'corregir'] as const)(
    'con el depósito de un turno rechaza %s la nota que lo confirmó',
    async (cambio) => {
      const caso = casoCon([], { depositosDeCaja: [7] });
      await expect(caso.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio })).rejects.toMatchObject({
        codigo: 'movimiento_de_un_deposito_de_caja',
      });
    },
  );

  it('con la devolución de un saldo a favor rechaza anular, y anulada solo eliminar', async () => {
    const vigente = casoCon([], { devoluciones: [{ estado: 'vigente' }] });
    await expect(vigente.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'anular' })).rejects.toMatchObject({
      codigo: 'movimiento_de_una_devolucion',
    });
    const anulada = casoCon([], { devoluciones: [{ estado: 'anulado' }] });
    await expect(anulada.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'anular' })).resolves.toBeUndefined();
    await expect(anulada.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'eliminar' })).rejects.toMatchObject({
      codigo: 'movimiento_de_una_devolucion',
    });
  });

  it('sin cobro no hace nada', async () => {
    await expect(
      casoCon([]).ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'eliminar' }),
    ).resolves.toBeUndefined();
  });

  it('con un cobro anulado solo rechaza eliminar la nota', async () => {
    const caso = casoCon([cobro('anulado')]);
    await expect(caso.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'corregir' })).resolves.toBeUndefined();
    await expect(caso.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'eliminar' })).rejects.toMatchObject({
      codigo: 'movimiento_de_un_cobro',
    });
  });

  it('con un depósito de efectivo vigente rechaza cualquier cambio', async () => {
    const caso = casoCon([], { depositos: [{ id: crypto.randomUUID(), estado: 'vigente' }] });
    await expect(caso.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'anular' })).rejects.toMatchObject({
      codigo: 'movimiento_de_un_deposito_de_efectivo',
    });
  });

  it('con un depósito anulado solo rechaza eliminar la nota', async () => {
    const caso = casoCon([], { depositos: [{ id: crypto.randomUUID(), estado: 'anulado' }] });
    await expect(caso.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'corregir' })).resolves.toBeUndefined();
    await expect(caso.ejecutar(operador, { movimientoId: MOVIMIENTO, cambio: 'eliminar' })).rejects.toMatchObject({
      codigo: 'movimiento_de_un_deposito_de_efectivo',
    });
  });
});
