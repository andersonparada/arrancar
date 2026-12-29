import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiNotasDeVenta, type NotaPedida } from '../../servicios/notas-de-venta.api';
import { usarNotasDeVenta } from './usar-notas-de-venta';

const NOTA: NotaPedida = {
  clase: 'debito',
  conceptoDeIngresoId: 'c1',
  monto: '56.00',
  motivo: 'Flete',
  interes: false,
};
const REVISION = { tipoDte: 'NDEB' as const, total: '56.00', iva: '6.00', avisos: [] };

describe('pedir una nota desde la ficha', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    vi.spyOn(apiNotasDeVenta, 'revisar').mockResolvedValue(REVISION);
    vi.spyOn(apiNotasDeVenta, 'pedir').mockResolvedValue({ id: 'n1', avisos: [] });
    vi.spyOn(apiNotasDeVenta, 'deLaVenta').mockResolvedValue({ notas: [] } as never);
  });

  it('si no se confirma el resumen, no se pide nada', async () => {
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    const { peticion } = usarNotasDeVenta('v1', async () => {});
    peticion.abierta.value = true;

    await peticion.pedir(NOTA);

    expect(apiNotasDeVenta.pedir).not.toHaveBeenCalled();
    expect(peticion.abierta.value).toBe(true);
  });

  it('confirmada, se pide, se cierra la ventana y se vuelve a leer la venta', async () => {
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    const alCambiar = vi.fn(async () => {});
    const { peticion } = usarNotasDeVenta('v1', alCambiar);
    peticion.abierta.value = true;

    await peticion.pedir(NOTA);

    expect(apiNotasDeVenta.pedir).toHaveBeenCalledWith('v1', NOTA);
    expect(peticion.abierta.value).toBe(false);
    expect(alCambiar).toHaveBeenCalled();
  });
});
