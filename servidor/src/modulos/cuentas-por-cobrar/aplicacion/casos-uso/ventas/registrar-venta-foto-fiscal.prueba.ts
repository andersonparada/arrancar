import { beforeEach, describe, expect, it } from 'vitest';
import { EscenarioDeVentasEnMemoria } from '../../../pruebas/escenario-de-ventas.js';

let e: EscenarioDeVentasEnMemoria;

beforeEach(async () => {
  e = await new EscenarioDeVentasEnMemoria().preparar();
});

describe('RegistrarVenta: la foto fiscal (§3.6)', () => {
  it('copia a la venta el NIT, el nombre y el régimen del mes de la empresa', async () => {
    e.paraVender.fiscal = { nit: '5300002', nombre: 'Mi empresa', regimenIva: 'general', regimenIsr: 'utilidades' };

    await e.registrar.ejecutar(e.operador, e.solicitud());

    expect(e.ventas.guardadas[0]).toMatchObject({ regimenIva: 'general', regimenIsr: 'utilidades' });
    expect(e.ventas.guardadas[0]!.fotoFiscal).toMatchObject({ empresa: { nit: '5300002', nombre: 'Mi empresa' } });
  });

  it('sin historial fiscal el régimen queda vacío', async () => {
    await e.registrar.ejecutar(e.operador, e.solicitud());

    expect(e.ventas.guardadas[0]).toMatchObject({ regimenIva: null, regimenIsr: null });
  });
});
