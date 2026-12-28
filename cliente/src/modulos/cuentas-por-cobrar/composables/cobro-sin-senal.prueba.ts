import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiVentas } from '../servicios/ventas.api';
import { usarCobro } from './usar-cobro';

const datos = { pagos: [], motivo: null, motivoTexto: '' };

const cobroNuevo = () =>
  usarCobro({
    cajaId: () => 'c1',
    formaId: () => 'f1',
    esDirecta: () => false,
    lineas: () => [{ productoId: 'p', nombre: 'Queso', precioEnCentavos: 1000, cantidad: '1', descuento: null }],
    totales: () => ({ subtotal: 1000, descuento: 0, total: 1000 }),
  });

describe('cobrar con la señal cortada', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(apiVentas, 'registrar').mockRejectedValue(new Error('No hay conexión'));
  });

  it('en el primer corte solo queda «No cobre de nuevo»; si «Comprobar» falla, se dice el error', async () => {
    const error = vi.spyOn(usarAvisos(), 'error');
    const cobro = cobroNuevo();

    await cobro.cobrar(datos);

    expect(cobro.sinConfirmar.value).toBe(true);
    expect(error).not.toHaveBeenCalled();

    await cobro.comprobar();

    expect(error).toHaveBeenCalledWith('No hay conexión');
  });
});
