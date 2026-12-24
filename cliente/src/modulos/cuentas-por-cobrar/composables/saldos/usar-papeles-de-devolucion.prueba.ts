import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick, ref } from 'vue';
import { apiSaldos } from '../../servicios/saldos.api';
import type { ConstanciaDeDevolucion, Devolucion } from '../../servicios/tipos-de-saldos';
import { usarPapelesDeDevolucion } from './usar-papeles-de-devolucion';

const hoja = { anulada: false } as unknown as ConstanciaDeDevolucion;

function papelesDeUnaDevolucion() {
  const devolucion = ref<Pick<Devolucion, 'id' | 'estado'>>({ id: 'd1', estado: 'vigente' });
  const papeles = usarPapelesDeDevolucion(
    () => devolucion.value,
    async () => undefined,
  );
  const anular = async () => {
    devolucion.value = { id: 'd1', estado: 'anulado' };
    await nextTick();
  };
  return { papeles, anular };
}

describe('la constancia abierta cuando cambia la devolución', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('al anular se descarta la hoja que decía vigente, y al verla de nuevo se pide otra vez', async () => {
    const traer = vi.spyOn(apiSaldos, 'constanciaDeDevolucion').mockResolvedValue(hoja);
    const { papeles, anular } = papelesDeUnaDevolucion();
    await papeles.abrir();
    expect(papeles.hoja.value).toStrictEqual(hoja);

    await anular();

    expect(papeles.hoja.value).toBeNull();
    await papeles.abrir();
    expect(traer).toHaveBeenCalledTimes(2);
  });

  it('una hoja pedida antes de anular no se muestra si llega después', async () => {
    let responder!: (recibida: ConstanciaDeDevolucion) => void;
    vi.spyOn(apiSaldos, 'constanciaDeDevolucion').mockReturnValue(new Promise((resolver) => (responder = resolver)));
    const { papeles, anular } = papelesDeUnaDevolucion();
    const pedido = papeles.abrir();

    await anular();
    responder(hoja);
    await pedido;

    expect(papeles.hoja.value).toBeNull();
  });
});
