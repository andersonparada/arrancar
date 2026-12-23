import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { apiMostrador, type ExistenciasDelMostrador, type ProductoDelMostrador } from '../servicios/mostrador.api';
import { usarCarrito } from './usar-carrito';
import { usarExistenciasDelMostrador } from './usar-existencias-del-mostrador';

vi.mock('../servicios/mostrador.api', () => ({ apiMostrador: { existencias: vi.fn() } }));

const deLaCaja = (cajaId: string) => ({ cajaId, controlaExistencias: true, articulos: [] }) as unknown;
const puesto = () => ({ carrito: usarCarrito(), esPedido: ref(false), puedePedir: () => false });
const asentar = async () => {
  await new Promise((resolver) => setTimeout(resolver));
  await nextTick();
};

describe('existencia en el mostrador', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('descarta la respuesta de una caja que ya no es la elegida', async () => {
    const responder: Record<string, () => void> = {};
    vi.mocked(apiMostrador.existencias).mockImplementation(
      (cajaId) =>
        new Promise((resolver) => {
          responder[cajaId] = () => resolver(deLaCaja(cajaId) as ExistenciasDelMostrador);
        }),
    );
    const cajaId = ref<string | null>('c1');
    const { existencias } = usarExistenciasDelMostrador(cajaId, ref([]), puesto());
    cajaId.value = 'c2';
    await asentar();
    responder.c2!();
    responder.c1!();
    await asentar();

    expect(existencias.value?.cajaId).toBe('c2');
  });

  it('un producto bloqueado no se suma a la venta', async () => {
    vi.mocked(apiMostrador.existencias).mockResolvedValue(deLaCaja('c1') as ExistenciasDelMostrador);
    const sinVinculo = { id: 'p1', nombre: 'Queso', tipo: 'bien_sin_existencia', componentes: [], precio: '1.00' };
    const producto = sinVinculo as unknown as ProductoDelMostrador;
    const deEste = puesto();
    const { elegir } = usarExistenciasDelMostrador(ref('c1'), ref([producto]), deEste);
    await asentar();

    expect(elegir(producto)).toBe(false);
    expect(deEste.carrito.lineas.value).toEqual([]);
  });
});
