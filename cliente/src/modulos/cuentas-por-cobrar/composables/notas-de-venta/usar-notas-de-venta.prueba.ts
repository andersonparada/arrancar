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
  lineaId: null,
  claveDeIdempotencia: 'k1',
};
const REVISION = { tipoDte: 'NDEB' as const, total: '56.00', iva: '6.00', avisos: [] };

describe('pedir una nota desde la ficha', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    vi.spyOn(apiNotasDeVenta, 'revisar').mockResolvedValue(REVISION);
    vi.spyOn(apiNotasDeVenta, 'pedir').mockResolvedValue({ id: 'n1', avisos: [], repetida: false });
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

  it('si el envío anterior sí había llegado, lo dice y no promete otra nota', async () => {
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    vi.spyOn(apiNotasDeVenta, 'pedir').mockResolvedValue({ id: 'n1', avisos: [], repetida: true });
    const exito = vi.spyOn(usarAvisos(), 'exito');

    await usarNotasDeVenta('v1', async () => {}).peticion.pedir(NOTA);

    expect(exito).toHaveBeenCalledWith('Esa nota ya se había pedido: no se pidió otra.');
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
