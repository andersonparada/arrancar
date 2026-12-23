import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiAutorizaciones } from '../../servicios/autorizaciones.api';
import { apiVentas } from '../../servicios/ventas.api';
import { usarCobro, type EntornoDeCobro } from '../usar-cobro';

const directa: EntornoDeCobro = {
  cajaId: () => 'caja',
  formaId: () => 'forma',
  esDirecta: () => true,
  lineas: () => [],
  totales: () => ({ subtotal: 10000, descuento: 0, total: 10000 }),
};
const error = (codigo: string, detalles: unknown = null) =>
  new ErrorApi(422, { codigo, mensaje: codigo, detalles: detalles as never });
const credenciales = { usuario: 'ana', contrasena: 'x' };
const mixta = {
  motivo: null,
  motivoTexto: '',
  pagos: [{ medioId: 'm', monto: '30.00' }],
  clienteId: 'c',
  condicion: 'mixto' as const,
};

describe('cobrar una venta mixta en la directa', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('autoriza lo recibido y, si la autorización ya no sirve, la vuelve a pedir y la venta pasa', async () => {
    const registrar = vi
      .spyOn(apiVentas, 'registrar')
      .mockRejectedValueOnce(error('autorizacion_requerida'))
      .mockRejectedValueOnce(error('autorizacion_invalida', { accion: 'cobro_directo_sobre_tope' }))
      .mockResolvedValueOnce({ id: 'v' } as never);
    const solicitar = vi
      .spyOn(apiAutorizaciones, 'solicitar')
      .mockResolvedValueOnce({ autorizacionId: 'vieja' } as never)
      .mockResolvedValueOnce({ autorizacionId: 'nueva' } as never);
    const cobro = usarCobro(directa);

    await cobro.cobrar(mixta);
    expect(cobro.montoAutorizado.value).toBe('30.00');
    await cobro.autorizar(credenciales);
    expect(cobro.autorizacionPedida.value).toBe('cobro_directo_sobre_tope');
    await cobro.autorizar(credenciales);

    expect(solicitar).toHaveBeenCalledWith(expect.objectContaining({ monto: '30.00' }));
    expect(registrar.mock.calls.at(-1)![0]).toMatchObject({ autorizacionDeCobroDirectoId: 'nueva' });
    expect(cobro.venta.value).toMatchObject({ id: 'v' });
  });
});
