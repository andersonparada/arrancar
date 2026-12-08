import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CobroDeUnMovimiento, RepositorioDeCobros } from '../../puertos/puertos-de-cobros.js';
import { AtenderMovimientoPorCambiar } from './atender-movimiento-por-cambiar.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const operador = operadorDePrueba();
const MOVIMIENTO = crypto.randomUUID();

function casoCon(cobrosDelMovimiento: CobroDeUnMovimiento[]) {
  const cobros = { delMovimiento: async () => cobrosDelMovimiento } as unknown as RepositorioDeCobros;
  return new AtenderMovimientoPorCambiar({ guardia: guardiaDePrueba(), cobros });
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
});
