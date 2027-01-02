import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope } from 'vue';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { apiPagos } from '../../servicios/pagos.api';
import { usarPagosDeLaFicha } from './usar-pagos-de-la-ficha';

const ficha = {
  ...{ id: 'd1', destino: 'libro-de-compras', tipo: 'factura', estado: 'vigente', retenciones: [] },
  ...{ moneda: 'GTQ', fechaEmision: '2027-01-05', proveedorId: 'p1' },
} as unknown as FichaDeDocumento;

beforeEach(() => {
  vi.restoreAllMocks();
  setActivePinia(createPinia());
});

describe('la ficha de una compra después de anotar su pago', () => {
  it('vuelve a pedir la factura: lo que deja hacer cambió', async () => {
    vi.spyOn(apiPagos, 'consultar').mockResolvedValue({ situacion: 'sin_pagar', saldo: '112.00', pagos: [] });
    vi.spyOn(apiPagos, 'opciones').mockRejectedValue(new Error('no hace falta'));
    vi.spyOn(apiPagos, 'anotar').mockResolvedValue({ pagoId: 'x', avisos: [] });
    const refrescar = vi.fn().mockResolvedValue(undefined);
    const pago = effectScope().run(() => usarPagosDeLaFicha(() => ficha, refrescar))!;
    pago.abrir('yaSePago');

    await pago.guardar();

    expect(refrescar).toHaveBeenCalledOnce();
  });
});
