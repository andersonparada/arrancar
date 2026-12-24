import { beforeEach, describe, expect, it } from 'vitest';
import { eventoRegistrado } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { armarEscenarioDeApertura, operador } from '../../../pruebas/escenario-de-apertura.soporte.js';

/** CT-ORI-h: al rearmar, lo registrado tarde y anulado se vuelve a asentar contra lo que traiga la apertura nueva. */

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeApertura>>;
let e: Escenario;

beforeEach(async () => {
  e = await armarEscenarioDeApertura();
});

describe('cancelar las aperturas con anulaciones registradas tarde', () => {
  it('el ajuste registrado tarde y anulado: anula las dos y la anulación queda pendiente', async () => {
    e.enlaces.enlazar('perdidas_no_deducibles', e.banco.id);
    const inicio = await e.inicio();
    await e.armar.ejecutar(operador, inicio);
    const datos = { ajusteId: 'a-1', serie: 'N', numero: '1', causa: 'otra', proveedorId: 'prov-1' };
    const registrado = {
      ...eventoRegistrado('cuentas-por-pagar.ajuste_registrado', {
        ...{ ...datos, fecha: '2025-12-20', efecto: 'perdida', montoEnQuetzalesCentavos: 5_000 },
      }),
      ocurridoEn: new Date(),
    };
    const anulado = {
      ...eventoRegistrado('cuentas-por-pagar.ajuste_anulado', { ajusteId: 'a-1', fecha: '2025-12-28' }),
      ocurridoEn: new Date(),
    };
    await e.avisar(registrado);
    await e.avisar(anulado);

    await e.cancelar.ejecutar(operador, { inicio, motivo: 'x' });

    expect(e.partidasAutomaticas().map((p) => p.instantanea().estado)).toEqual(['anulada', 'anulada']);
    expect(e.hechos.de(anulado.id)?.estado).toBe('pendiente');
  });
});
