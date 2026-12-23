import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiAutorizaciones } from '../../servicios/autorizaciones.api';
import { apiVentas, type Venta } from '../../servicios/ventas.api';
import { usarEnvioDeLaEntrega } from './usar-envio-de-la-entrega';

const venta = { id: 'v1', cajaId: 'c1', turnoId: null } as Venta;
const error = (codigo: string, detalles: unknown = null) =>
  new ErrorApi(422, { codigo, mensaje: codigo, detalles: detalles as never });

const alEntregar = vi.fn();
const alYaNoEstar = vi.fn();
const nueva = () =>
  usarEnvioDeLaEntrega({
    venta: () => venta,
    porFinanciar: () => 4000,
    cobrado: () => 1000,
    pedido: () => ({ pagos: [], motivoDeControl: null, motivoDeControlTexto: null, lotes: [] }),
    alEntregar,
    alYaNoEstar,
  });

describe('enviar la entrega de un pedido', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
    alEntregar.mockReset();
    alYaNoEstar.mockReset();
  });

  it('pide la autorización del límite y repite la entrega con ella', async () => {
    const entregar = vi
      .spyOn(apiVentas, 'entregar')
      .mockRejectedValueOnce(error('limite_de_credito_excedido', { autorizable: true }))
      .mockResolvedValueOnce(venta);
    const solicitar = vi.spyOn(apiAutorizaciones, 'solicitar').mockResolvedValue({ autorizacionId: 'a1' } as never);
    const envio = nueva();

    await envio.entregar();
    expect(envio.autorizacionPedida.value).toBe('exceder_limite');
    await envio.autorizar({ usuario: 'ana', contrasena: 'x' });

    expect(solicitar).toHaveBeenCalledWith(expect.objectContaining({ monto: '40.00', referencia: 'v1' }));
    expect(entregar).toHaveBeenLastCalledWith('v1', expect.objectContaining({ autorizacionDeLimiteId: 'a1' }));
    expect(alEntregar).toHaveBeenCalledOnce();
  });

  it('pide el motivo cuando el servidor lo exige', async () => {
    vi.spyOn(apiVentas, 'entregar').mockRejectedValue(error('motivo_de_control_obligatorio'));
    const envio = nueva();

    await envio.entregar();

    expect(envio.motivoPedido.value).toBe(true);
    expect(alEntregar).not.toHaveBeenCalled();
  });

  it('si la respuesta se perdió y ya estaba entregado, vuelve a leer el pedido', async () => {
    vi.spyOn(apiVentas, 'entregar').mockRejectedValue(error('pedido_no_entregable'));

    await nueva().entregar();

    expect(alYaNoEstar).toHaveBeenCalledOnce();
  });

  it('descarta la autorización que ya no sirve, la vuelve a pedir y entrega', async () => {
    const entregar = vi
      .spyOn(apiVentas, 'entregar')
      .mockRejectedValueOnce(error('autorizacion_requerida'))
      .mockRejectedValueOnce(error('autorizacion_invalida', { accion: 'cobro_directo_sobre_tope' }))
      .mockResolvedValueOnce(venta);
    vi.spyOn(apiAutorizaciones, 'solicitar')
      .mockResolvedValueOnce({ autorizacionId: 'vieja' } as never)
      .mockResolvedValueOnce({ autorizacionId: 'nueva' } as never);
    const envio = nueva();

    await envio.entregar();
    await envio.autorizar({ usuario: 'ana', contrasena: 'x' });
    expect(envio.autorizacionPedida.value).toBe('cobro_directo_sobre_tope');
    await envio.autorizar({ usuario: 'ana', contrasena: 'x' });

    expect(entregar).toHaveBeenLastCalledWith('v1', expect.objectContaining({ autorizacionDeCobroDirectoId: 'nueva' }));
    expect(alEntregar).toHaveBeenCalledOnce();
  });
});
