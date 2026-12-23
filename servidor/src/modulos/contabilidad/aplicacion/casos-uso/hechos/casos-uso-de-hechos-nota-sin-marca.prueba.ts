import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeLaPuente,
  compraDeLaNota,
  notaAplicada,
  notaQuitada,
  type EscenarioDeLaPuente,
} from '../../../pruebas/escenario-de-salidas-de-la-puente.soporte.js';

/** CT-ORI-g: la nota de crédito sin marca aplicada a un activo, y su anulación. */
let e: EscenarioDeLaPuente;

beforeEach(async () => {
  e = await armarEscenarioDeLaPuente();
});

const saldos = () => ({
  activo: e.saldo(e.cuentas.activo),
  puente: e.saldo(e.cuentas.puente),
  transitoria: e.saldo(e.cuentas.transitoria),
});

describe('anular una nota sin marca aplicada antes del inicio contable', () => {
  const fecha = '2025-12-15';

  it.each([
    ['en un activo', {}],
    ['en una mejora', { enMejora: true }],
  ])('%s: la puente queda en cero y el importe en la transitoria', async (_caso, donde) => {
    const aplicada = notaAplicada({ fecha, ...donde });
    await e.avisar(aplicada);
    expect(e.hechos.de(aplicada.id)!.estado).toBe('anterior_al_inicio');

    await e.avisar(notaQuitada({ fecha: '2026-02-10', ...donde }));

    expect(saldos()).toEqual({ activo: 100_000, puente: 0, transitoria: -100_000 });
  });

  it('sin crédito fiscal va el costo completo, en una sola línea de la transitoria', async () => {
    const compra = compraDeLaNota({ costoCentavos: 112_000, ivaNoAcreditableCentavos: 12_000 });

    await e.avisar(notaAplicada({ fecha, compra }), notaQuitada({ fecha: '2026-02-10', compra }));

    expect(saldos()).toEqual({ activo: 112_000, puente: 0, transitoria: -112_000 });
  });

  it('anulada también antes del inicio, no lleva partida', async () => {
    await e.avisar(notaAplicada({ fecha }), notaQuitada({ fecha: '2025-12-20' }));

    expect(e.partidasAutomaticas()).toEqual([]);
  });

  it('vuelta a aplicar, la puente y la transitoria quedan en cero', async () => {
    await e.avisar(notaAplicada({ fecha }), notaQuitada({ fecha: '2026-02-10' }));
    await e.avisar(notaAplicada({ clave: 'otra-vez', fecha: '2026-02-11' }));

    // La apertura recogió la nota: al aplicarla ahora va contra la transitoria.
    expect(saldos()).toEqual({ activo: 0, puente: 0, transitoria: 0 });
  });
});
