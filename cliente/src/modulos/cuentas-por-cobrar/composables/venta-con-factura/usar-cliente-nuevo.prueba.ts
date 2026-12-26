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
  const idDeCliente = vi.fn(async (_terceroId: string) => 'c1');
  return { registrar, idDeCliente, alCrear, nuevo: usarClienteNuevo(alCrear, { registrar, idDeCliente }) };
}

const conflicto = (nit: string | null) =>
  new ErrorApi(409, {
    codigo: 'conflicto',
    mensaje: 'Ya hay alguien parecido.',
    detalles: { duplicados: [{ id: 't9', nombreMostrar: 'Juana Pérez', nit, dpi: null }] },
  });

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
    const ficha = vi.spyOn(http, 'obtener').mockResolvedValue({ ...CREADO, cliente: { id: 'c1' } });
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
    expect(ficha).toHaveBeenCalledWith('/terceros/t1');
    expect(alCrear).toHaveBeenCalledWith({ id: 'c1', nombre: 'Juana Pérez', identificador: '1234567-9' });
    expect(nuevo.edicion.value).toBeNull();
  });

  it('ante un parecido pregunta y, si se confirma, lo registra', async () => {
    const registrar = vi.fn().mockRejectedValueOnce(conflicto(null)).mockResolvedValue(CREADO);
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    const { nuevo, alCrear } = preparar(registrar);
    nuevo.abrir('Juana');

    await nuevo.guardar();

    expect(registrar).toHaveBeenLastCalledWith(expect.anything(), true);
    expect(alCrear).toHaveBeenCalled();
  });

  it('un NIT que ya tiene otro sale en su campo, sin ofrecer guardarlo, y la ventana sigue abierta', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar');
    const { nuevo, alCrear } = preparar(vi.fn().mockRejectedValue(conflicto('1234567K')));
    nuevo.abrir('1234567-k');
    nuevo.edicion.value!.nombres = 'Juana';

    await nuevo.guardar();

    expect(nuevo.errores.value).toEqual({ nit: 'Ese NIT ya está registrado para Juana Pérez.' });
    expect(nuevo.edicion.value).not.toBeNull();
    expect([confirmar.mock.calls.length, alCrear.mock.calls.length]).toEqual([0, 0]);
  });

  it('«CF» repetido es solo un parecido: pregunta', async () => {
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    const { nuevo } = preparar(vi.fn().mockRejectedValue(conflicto('CF')));
    nuevo.abrir('Juana');
    nuevo.edicion.value!.nit = 'cf';

    await nuevo.guardar();

    expect(confirmar).toHaveBeenCalled();
    expect(nuevo.errores.value).toEqual({});
  });

  it('si no puede leer al recién registrado, cierra y avisa: no se vuelve a crear', async () => {
    const error = vi.spyOn(usarAvisos(), 'error');
    const { nuevo, registrar, idDeCliente, alCrear } = preparar();
    idDeCliente.mockRejectedValue(new Error('sin conexión'));
    nuevo.abrir('Juana');

    await nuevo.guardar();
    await nuevo.guardar();

    expect(registrar).toHaveBeenCalledTimes(1);
    expect(nuevo.edicion.value).toBeNull();
    expect(alCrear).not.toHaveBeenCalled();
    expect(error).toHaveBeenCalledWith('Se registró a Juana Pérez, pero no se pudo elegir. Búsquelo por su nombre.');
  });

  it('cancelar no registra ni cambia el cliente de la factura', () => {
    const { nuevo, registrar, alCrear } = preparar();
    nuevo.abrir('Juana');

    nuevo.cerrar();

    expect([registrar.mock.calls.length, alCrear.mock.calls.length]).toEqual([0, 0]);
    expect(nuevo.edicion.value).toBeNull();
  });
});
