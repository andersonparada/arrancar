import { ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { abonoCerrado, abonoNuevo, type EdicionDeAbono } from './abono-de-descuento';

vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({ error: vi.fn(), exito: vi.fn() }) }));
const listarAbonos = vi.fn();
const obtener = vi.fn();
vi.mock('../../servicios/descuentos.api', () => ({ apiDescuentos: { listarAbonos, obtener } }));

const { usarListaDeAbonos } = await import('./usar-lista-de-abonos');

const descuento = (saldo: string): Descuento => ({ id: 'd1', saldo }) as Descuento;

describe('la lista de abonos de la ventana', () => {
  beforeEach(() => {
    listarAbonos.mockReset().mockResolvedValue([]);
    obtener.mockReset().mockResolvedValue(descuento('50.00'));
  });

  it('trae los abonos y deja el descuento al día en la ventana abierta', async () => {
    const edicion = ref<EdicionDeAbono>(abonoNuevo(descuento('100.00'), 'Ana'));
    await usarListaDeAbonos(edicion).cargar();

    expect(edicion.value.descuento?.saldo).toBe('50.00');
  });

  it('si la ventana se cerró mientras cargaba, no escribe sobre ella', async () => {
    const edicion = ref<EdicionDeAbono>(abonoNuevo(descuento('100.00'), 'Ana'));
    const lista = usarListaDeAbonos(edicion);
    const cargando = lista.cargar();
    edicion.value = abonoCerrado();
    await cargando;

    expect(edicion.value.descuento).toBeNull();
    expect(lista.abonos.value).toEqual([]);
  });
});
