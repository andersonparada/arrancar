import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { createPinia, setActivePinia } from 'pinia';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiPagosEnCaja } from '../../servicios/pagos-en-caja.api';
import { usarCobroEnCaja } from './usar-cobro-en-caja';

vi.mock('../../servicios/pagos-en-caja.api', () => ({
  apiPagosEnCaja: { opciones: vi.fn(), buscarClientes: vi.fn(), deuda: vi.fn(), registrar: vi.fn(), delTurno: vi.fn() },
}));

const api = vi.mocked(apiPagosEnCaja);
const deuda = {
  clienteId: 'c',
  clienteNombre: 'Ana',
  saldo: '100.00',
  cargos: [
    {
      id: 'f',
      clase: 'formal',
      documento: 'A-1',
      fecha: '2026-12-01',
      vencimiento: null,
      saldo: '100.00',
      vencido: false,
    },
  ],
};

const deudaDe = (...cargos: Array<[string, string]>) => ({
  ...deuda,
  cargos: cargos.map(([id, saldo]) => ({ ...deuda.cargos[0]!, id, saldo })),
});

async function pantallaConCliente() {
  const pantalla = usarCobroEnCaja();
  pantalla.opciones.datos.value = {
    turnos: [{ turnoId: 't', cajaId: 'k', caja: 'Caja 1', numero: 1 }],
    medios: [{ id: 'm', nombre: 'Efectivo', medio: 'efectivo', pideReferencia: false }],
    claseSugerida: null,
  };
  await nextTick();
  pantalla.elegirCliente({ id: 'c', nombre: 'Ana', identificador: null });
  await vi.waitFor(() => expect(pantalla.deuda.deuda.value).not.toBeNull());
  pantalla.edicion.value.monto = '60';
  pantalla.repartir();
  return pantalla;
}

describe('cobro en caja', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.resetAllMocks();
    api.deuda.mockResolvedValue(deuda as never);
    api.delTurno.mockResolvedValue([]);
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
  });

  it('reparte lo recibido desde lo más viejo y registra con la misma clave al reintentar', async () => {
    const pantalla = await pantallaConCliente();
    await nextTick();
    expect(pantalla.edicion.value.aplicado).toEqual({ f: '60.00' });
    api.registrar.mockRejectedValueOnce(new ErrorApi(500, { codigo: 'error', mensaje: 'Se cortó' }));
    api.registrar.mockResolvedValueOnce({ recibos: [], avisos: [] });
    await pantalla.registrar();
    await pantalla.registrar();
    const [primero, segundo] = api.registrar.mock.calls;
    expect(segundo![0]).toEqual(primero![0]);
    expect(pantalla.resultado.value).not.toBeNull();
    expect(pantalla.sinConfirmar.value).toBeNull();
  });

  it.each([
    ['sin conexión', new ErrorApi(0, { codigo: 'sin_conexion', mensaje: 'Sin conexión' })],
    ['ocupado', new ErrorApi(409, { codigo: 'operacion_ocupada', mensaje: 'Intente de nuevo' })],
    ['una respuesta ilegible', new TypeError('respuesta cortada')],
  ])('si el pago entró y la respuesta se perdió (%s), reenvía lo mismo sin preguntar', async (_caso, fallo) => {
    const antes = deudaDe(['a', '50.00'], ['b', '100.00']);
    api.deuda.mockResolvedValue(antes as never);
    const pantalla = await pantallaConCliente();
    expect(pantalla.edicion.value.aplicado).toEqual({ a: '50.00', b: '10.00' });
    api.deuda.mockResolvedValue(deudaDe(['b', '90.00']) as never);
    api.registrar.mockRejectedValueOnce(fallo);
    await pantalla.registrar();
    expect(pantalla.sinConfirmar.value).not.toBeNull();
    api.registrar.mockResolvedValueOnce({ recibos: [], avisos: [] });
    await pantalla.registrar();
    const [primero, segundo] = api.registrar.mock.calls;
    expect(segundo![0]).toEqual(primero![0]);
    expect(api.deuda).toHaveBeenCalledTimes(1);
    expect(usarAvisos().confirmar).toHaveBeenCalledTimes(1);
    expect(pantalla.resultado.value).not.toBeNull();
  });

  it('tras cualquier fallo vuelve a traer los pagos del turno; la deuda, solo si fue un rechazo', async () => {
    const pantalla = await pantallaConCliente();
    pantalla.edicion.value.turnoId = 't';
    await vi.waitFor(() => expect(api.delTurno).toHaveBeenCalledTimes(1));
    api.registrar.mockRejectedValueOnce(new ErrorApi(503, { codigo: 'error', mensaje: 'Caído' }));
    await pantalla.registrar();
    expect(api.delTurno).toHaveBeenCalledTimes(2);
    expect(api.deuda).toHaveBeenCalledTimes(1);
    api.registrar.mockRejectedValueOnce(new ErrorApi(422, { codigo: 'aplicacion_mayor', mensaje: 'Ya no debe' }));
    await pantalla.registrar();
    expect(api.delTurno).toHaveBeenCalledTimes(3);
    expect(api.deuda).toHaveBeenCalledTimes(2);
    expect(pantalla.sinConfirmar.value).toBeNull();
  });

  it.each([401, 403])('un %i en el reintento no desbloquea: el primer envío pudo entrar', async (estado) => {
    const pantalla = await pantallaConCliente();
    api.registrar.mockRejectedValueOnce(new ErrorApi(0, { codigo: 'sin_conexion', mensaje: 'Sin conexión' }));
    await pantalla.registrar();
    api.registrar.mockRejectedValueOnce(new ErrorApi(estado, { codigo: 'no_autorizado', mensaje: 'Sin sesión' }));
    await pantalla.registrar();
    expect(pantalla.sinConfirmar.value).not.toBeNull();
    api.registrar.mockResolvedValueOnce({ recibos: [], avisos: [] });
    await pantalla.registrar();
    const [primero, , tercero] = api.registrar.mock.calls;
    expect(tercero![0]).toEqual(primero![0]);
  });

  it('un pago sin confirmar solo se deja si el cajero lo pide a sabiendas', async () => {
    const pantalla = await pantallaConCliente();
    api.registrar.mockRejectedValueOnce(new ErrorApi(0, { codigo: 'sin_conexion', mensaje: 'Sin conexión' }));
    await pantalla.registrar();
    vi.mocked(usarAvisos().confirmar).mockResolvedValueOnce(false);
    await pantalla.descartar();
    expect(pantalla.sinConfirmar.value).not.toBeNull();
    await pantalla.descartar();
    expect(pantalla.sinConfirmar.value).toBeNull();
    expect(pantalla.edicion.value.clienteId).toBeNull();
  });

  it('no envía nada si falta algo ni si el cajero no confirma', async () => {
    const pantalla = await pantallaConCliente();
    pantalla.edicion.value.medioId = null;
    await pantalla.registrar();
    expect(pantalla.errores.value).toHaveProperty('medioId');
    pantalla.edicion.value.medioId = 'm';
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);
    await pantalla.registrar();
    expect(api.registrar).not.toHaveBeenCalled();
  });
});
