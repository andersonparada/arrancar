import { describe, expect, it } from 'vitest';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { CorteDeComprasPagadas } from '../../puertos/puertos-de-pagos.js';
import { ResponderSaldosDeComprasPagadas } from './responder-saldos-de-proveedores.js';

const operador: Operador = { usuarioId: 'u-1', cuentaId: 'c-1', empresaId: 'e-1', esSuperacceso: false };

describe('los saldos de proveedores que el libro informa a Contabilidad', () => {
  it('se piden con la fecha de inicio de la empresa, desde la que cuenta lo anterior', async () => {
    const pedidos: CorteDeComprasPagadas[] = [];
    const responder = new ResponderSaldosDeComprasPagadas({
      unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
      consulta: {
        alCorte: async (corte) => {
          pedidos.push(corte);
          return { hayCompras: false, saldos: [] };
        },
      },
      empresa: { fechaDeInicio: async () => '2026-07-01' },
    });

    await responder.ejecutar(operador, { fecha: '2026-06-30', proposito: 'apertura' });

    expect(pedidos).toEqual([{ fecha: '2026-06-30', fechaDeInicio: '2026-07-01' }]);
  });
});
