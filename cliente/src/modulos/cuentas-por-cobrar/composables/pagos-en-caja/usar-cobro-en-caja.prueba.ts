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
    expect(primero![0].claveDeIdempotencia).toBe(segundo![0].claveDeIdempotencia);
    expect(pantalla.resultado.value).not.toBeNull();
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
