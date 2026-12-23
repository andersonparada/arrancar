import { beforeEach, describe, expect, it } from 'vitest';
import {
  armarEscenarioDeInventarios,
  compra,
  marca,
  notaDeCredito,
  NOTA,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';

let e: Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;

/** La empresa y la contabilidad empiezan el 1 de abril: lo emitido y lo descartado antes cae ese día. */
beforeEach(async () => {
  e = await armarEscenarioDeInventarios();
  e.carga.estado = { fechaDeInicio: '2026-04-01', cerrada: true };
  const inicio = (await e.inicios.obtener())!;
  inicio.cambiarDatos({ ...inicio.instantanea(), fecha: '2026-04-01' });
});

const saldos = () => ({ puente: e.saldo('puente_compras_de_inventario'), gasto: e.saldo('gasto_por_concepto') });
const fechas = () => [...new Set(e.partidasAutomaticas().map((partida) => partida.fecha))];

describe('el descarte de una compra anterior al inicio (CT-FI, casos 15 a 18)', () => {
  const descartada = async () => {
    await e.avisar(compra([{ enPuente: true }]));
    await e.avisar(marca(false, '2026-03-20'));
  };

  it('cae el día del inicio, con su compra, y la puente queda en cero', async () => {
    await descartada();

    expect(fechas()).toEqual(['2026-04-01']);
    expect(saldos()).toEqual({ puente: 0, gasto: 100_000 });
  });

  it.each(['2026-03-25', '2026-04-10'])('devuelta el %s, la puente vuelve a tener la compra', async (dia) => {
    await descartada();

    await e.avisar(marca(true, dia));

    expect(saldos()).toEqual({ puente: 100_000, gasto: 0 });
  });

  it('con su nota descartada y solo la nota devuelta, la puente queda con la nota', async () => {
    const deLaNota = { documentoId: NOTA, esNotaDeCredito: true };
    await descartada();
    await e.avisar(notaDeCredito({ enPuente: true }, { fechaEmision: '2026-03-12' }));
    await e.avisar(marca(false, '2026-03-20', deLaNota));

    expect(saldos()).toEqual({ puente: 0, gasto: 0 });
    await e.avisar(marca(true, '2026-04-10', deLaNota));
    expect(saldos()).toEqual({ puente: -100_000, gasto: 100_000 });
  });
});
