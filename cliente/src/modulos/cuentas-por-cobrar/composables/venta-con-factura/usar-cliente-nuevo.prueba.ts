import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { ClienteHttp, ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { ApiAltaDeCliente } from '../../servicios/alta-de-cliente.api';
import { usarClienteNuevo } from './usar-cliente-nuevo';

const CREADO = { id: 't1', nombreMostrar: 'Juana Pérez', nit: '1234567-9' };

function preparar(registrar = vi.fn(async (..._pedido: unknown[]) => CREADO)) {
  const alCrear = vi.fn();
  return { registrar, alCrear, nuevo: usarClienteNuevo(alCrear, { registrar }) };
}

beforeEach(() => setActivePinia(createPinia()));

describe('el cliente nuevo desde la venta con factura', () => {
  it('solo lo ofrece a quien puede registrar en el directorio y como cliente', () => {
    const sesion = usarSesion();
    const permitidos = ['terceros.crear'];
    vi.spyOn(sesion, 'puede').mockImplementation((permiso) => permitidos.includes(permiso));
    expect(preparar().nuevo.puede.value).toBe(false);

    permitidos.push('clientes.crear');
    expect(preparar().nuevo.puede.value).toBe(true);
  });

  it('pasa lo buscado al NIT si tiene números y, si no, a los nombres', () => {
    const { nuevo } = preparar();

    nuevo.abrir(' 1234567-9 ');
    expect(nuevo.edicion.value).toMatchObject({ nit: '1234567-9', nombres: '' });
    nuevo.abrir('Juana');
    expect(nuevo.edicion.value).toMatchObject({ nit: '', nombres: 'Juana' });
  });

  it('manda el papel de cliente y deja elegido al nuevo', async () => {
    const http = new ClienteHttp();
    const crear = vi.spyOn(http, 'crear').mockResolvedValue(CREADO);
    const alCrear = vi.fn();
    const nuevo = usarClienteNuevo(alCrear, new ApiAltaDeCliente(http));
    nuevo.abrir('Juana');

    await nuevo.guardar();

    expect(crear).toHaveBeenCalledWith(
      '/terceros',
      expect.objectContaining({
        nombres: 'Juana',
        nit: null,
        papel: { tipo: 'cliente', clase: 'directo', activo: true, notas: null },
      }),
    );
    expect(alCrear).toHaveBeenCalledWith({ id: 't1', nombre: 'Juana Pérez', identificador: '1234567-9' });
    expect(nuevo.edicion.value).toBeNull();
  });

  it('ante un parecido pregunta y, si se confirma, lo registra', async () => {
    const parecido = new ErrorApi(409, { codigo: 'conflicto', mensaje: 'Ya hay alguien parecido.' });
    const registrar = vi.fn().mockRejectedValueOnce(parecido).mockResolvedValue(CREADO);
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    const { nuevo, alCrear } = preparar(registrar);
    nuevo.abrir('Juana');

    await nuevo.guardar();

    expect(registrar).toHaveBeenLastCalledWith(expect.anything(), true);
    expect(alCrear).toHaveBeenCalled();
  });

  it('un NIT ya registrado sale en su campo y la ventana sigue abierta', async () => {
    const repetido = new ErrorApi(409, { codigo: 'nit_ya_registrado', mensaje: 'Ese NIT ya está registrado.' });
    const { nuevo, alCrear } = preparar(vi.fn().mockRejectedValue(repetido));
    nuevo.abrir('Juana');

    await nuevo.guardar();

    expect(nuevo.errores.value).toEqual({ nit: 'Ese NIT ya está registrado.' });
    expect(nuevo.edicion.value).not.toBeNull();
    expect(alCrear).not.toHaveBeenCalled();
  });

  it('cancelar no registra ni cambia el cliente de la factura', () => {
    const { nuevo, registrar, alCrear } = preparar();
    nuevo.abrir('Juana');

    nuevo.cerrar();

    expect([registrar.mock.calls.length, alCrear.mock.calls.length]).toEqual([0, 0]);
    expect(nuevo.edicion.value).toBeNull();
  });
});
