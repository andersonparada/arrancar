import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiDescuentos, type Descuento } from '../../servicios/descuentos.api';
import { apiEmbargos } from '../../servicios/embargos.api';
import { edicionNueva } from '../descuentos/edicion-de-descuento';
import { usarCorreccionDeLaOrden } from './usar-correccion-de-la-orden';

const orden = (cuentaDeEntrega: string) => ({
  porCompletar: false,
  oficioNumero: 'O-16',
  oficioSinNumero: false,
  oficioFecha: '2026-10-01',
  recibidaPor: 'Ana Pérez, oficina',
  entregaOrdenada: 'a_una_cuenta' as const,
  queTraeElOficio: null,
  recibidaALas: null,
  origenDeLaHora: null,
  receptorOrdenado: 'Sindicato',
  cuentaDeEntrega,
});

const embargo = (cuenta: string) =>
  ({
    ...edicionNueva({ fecha: '2026-10-01' }),
    id: 'o1',
    trabajadorId: 't1',
    clase: 'embargo_comun',
    expediente: 'E-1',
    fechaDeNotificacion: '2026-10-05',
    orden: orden(cuenta),
  }) as unknown as Descuento;

const abrirVentana = async () => {
  const pantalla = usarCorreccionDeLaOrden({ nombreDe: () => 'Berta', recargar: async () => {} });
  await pantalla.abrir(embargo('111-1'));
  return pantalla;
};

describe('la ventana de corregir una orden', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.spyOn(apiEmbargos, 'resoluciones').mockRejectedValue(new Error('sin lista'));
  });
  afterEach(() => vi.restoreAllMocks());

  it('parte de la orden como está en el servidor, no de la lista', async () => {
    vi.spyOn(apiDescuentos, 'obtener').mockResolvedValue(embargo('222-2'));
    const { ventana } = await abrirVentana();

    expect(ventana.value?.edicion.cuentaDeEntrega).toBe('222-2');
  });

  it('lo escrito en «a quién se entrega» no sale al corregir los datos del oficio', async () => {
    vi.spyOn(apiDescuentos, 'obtener').mockResolvedValue(embargo('111-1'));
    const completar = vi.spyOn(apiEmbargos, 'completarOficio').mockResolvedValue(embargo('111-1'));
    vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(true);
    const { ventana, guardar } = await abrirVentana();
    ventana.value!.parte = 'entrega';
    await nextTick();
    Object.assign(ventana.value!, { motivo: 'El juzgado cambió la cuenta' });
    ventana.value!.edicion.cuentaDeEntrega = '999-9';
    ventana.value!.parte = 'oficio';
    await nextTick();

    expect(ventana.value!.edicion.cuentaDeEntrega).toBe('111-1');
    expect(ventana.value!.motivo).toBe('');
    await guardar();
    expect(completar).toHaveBeenCalledWith('o1', expect.objectContaining({ cuentaDeEntrega: '111-1' }));
  });

  it('si no se puede traer la orden, no se abre con datos viejos', async () => {
    vi.spyOn(apiDescuentos, 'obtener').mockRejectedValue(new Error('Sin conexión'));
    const { ventana } = await abrirVentana();

    expect(ventana.value).toBeNull();
  });
});
