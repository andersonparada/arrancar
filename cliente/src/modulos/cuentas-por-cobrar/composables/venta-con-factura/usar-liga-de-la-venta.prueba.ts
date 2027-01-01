import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, ref } from 'vue';
import { apiLigas } from '../../servicios/ligas.api';
import type { FacturaEnEdicion } from './edicion-de-factura';
import { crearEnlaceDeLiga, usarLigaDeLaVenta } from './usar-liga-de-la-venta';

afterEach(() => vi.restoreAllMocks());

describe('aviso de ventas sin factura en «Venta con factura»', () => {
  it('cuenta solo las del cliente que dice el servidor, no las de mostrador de la lista', async () => {
    const mostrador = { ventaId: 'm', numero: '1', fecha: '2027-01-01', totalCentavos: 100 };
    vi.spyOn(apiLigas, 'porLigar').mockResolvedValue({
      ventas: [{ ...mostrador, condicion: 'contado', motivo: null }],
      enOtraCaja: 3,
      delCliente: 0,
      delDia: null,
    });
    const clienteId = ref<string | null>(null);
    const factura = { fechaDeEmision: '2027-01-01', numero: '', total: '' } as FacturaEnEdicion;

    const liga = effectScope().run(() =>
      usarLigaDeLaVenta({
        factura: () => factura,
        clienteId: () => clienteId.value,
        donde: () => ({ cajaId: 'caja', tipoConfirmado: false }),
        enlace: crearEnlaceDeLiga(),
        repetir: async () => {},
        alLigar: () => {},
      }),
    )!;
    clienteId.value = 'cliente';
    await vi.waitFor(() => expect(apiLigas.porLigar).toHaveBeenCalled());
    await Promise.resolve();

    expect(liga.ventasDelCliente.value).toBe(0);
  });
});
