import { beforeEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { apiPagos, type OpcionesDePago, type SentidoDelPago } from '../../servicios/pagos.api';
import { ESPERA_AL_BUSCAR, usarOpcionesDePago } from './usar-opciones-de-pago';

const flushPromises = () => new Promise((resolver) => setTimeout(resolver));

const respuesta: OpcionesDePago = {
  ...{ tipoDePersona: 'individual', movimientos: [] },
  ...{ hayMas: true, sinAccesoAlBanco: false },
  dineroGuardado: { lleva: false, conCajas: false, puedeSacar: true },
};

const montar = (sentido = ref<SentidoDelPago>('pago'), fecha = ref('')) =>
  effectScope().run(() => usarOpcionesDePago(true, { sentido, fecha }))!;
const pasarLaEspera = () => new Promise((resolver) => setTimeout(resolver, ESPERA_AL_BUSCAR + 20));

beforeEach(() => vi.restoreAllMocks());

describe('lo que las preguntas del pago piden al servidor', () => {
  it('distingue no haberlo podido traer de que falte el tipo de persona, y deja reintentar', async () => {
    const pedir = vi.spyOn(apiPagos, 'opciones').mockRejectedValueOnce(new Error('sin red'));
    pedir.mockResolvedValue(respuesta);
    const opciones = montar();
    await flushPromises();

    expect(opciones.value).toMatchObject({ fallo: true, tipoDePersona: undefined });
    opciones.value.reintentar();
    await flushPromises();
    expect(opciones.value).toMatchObject({ fallo: false, tipoDePersona: 'individual' });
  });

  it('busca en el servidor y una respuesta atrasada no pisa a la nueva', async () => {
    let soltarLaVieja = (_: OpcionesDePago) => {};
    const pedir = vi.spyOn(apiPagos, 'opciones').mockResolvedValue(respuesta);
    const opciones = montar();
    await flushPromises();
    pedir.mockImplementationOnce(() => new Promise((resolver) => (soltarLaVieja = resolver)));

    opciones.value.buscar('ch');
    await pasarLaEspera();
    opciones.value.buscar('cheque 7');
    await pasarLaEspera();
    soltarLaVieja({ ...respuesta, hayMas: false });
    await flushPromises();

    expect(pedir).toHaveBeenLastCalledWith('pago', 'cheque 7', '');
    expect(opciones.value).toMatchObject({ buscado: 'cheque 7', hayMas: true });
  });

  it('espera a que se deje de escribir antes de buscar', async () => {
    const pedir = vi.spyOn(apiPagos, 'opciones').mockResolvedValue(respuesta);
    const opciones = montar();
    await flushPromises();

    opciones.value.buscar('c');
    opciones.value.buscar('ch');
    opciones.value.buscar('che');
    await pasarLaEspera();

    expect(pedir).toHaveBeenCalledTimes(2);
    expect(pedir).toHaveBeenLastCalledWith('pago', 'che', '');
  });

  it('si la búsqueda falla conserva lo que ya había y lo dice aparte', async () => {
    const pedir = vi.spyOn(apiPagos, 'opciones').mockResolvedValue(respuesta);
    const opciones = montar();
    await flushPromises();
    pedir.mockRejectedValueOnce(new Error('sin red'));

    opciones.value.buscar('cheque');
    await pasarLaEspera();

    expect(opciones.value).toMatchObject({ fallo: false, falloDeBusqueda: true, tipoDePersona: 'individual' });
    opciones.value.reintentar();
    await flushPromises();
    expect(pedir).toHaveBeenLastCalledWith('pago', 'cheque', '');
    expect(opciones.value.falloDeBusqueda).toBe(false);
  });

  it('vuelve a pedir cuando cambia el día del pago', async () => {
    const pedir = vi.spyOn(apiPagos, 'opciones').mockResolvedValue(respuesta);
    const fecha = ref('2027-01-10');
    montar(ref<SentidoDelPago>('pago'), fecha);
    await flushPromises();

    fecha.value = '2027-01-05';
    await flushPromises();

    expect(pedir).toHaveBeenLastCalledWith('pago', '', '2027-01-05');
  });

  it('al cambiar entre pago y devolución no deja a la vista la lista de la otra', async () => {
    const sentido = ref<SentidoDelPago>('pago');
    const pedir = vi.spyOn(apiPagos, 'opciones').mockResolvedValue(respuesta);
    const opciones = montar(sentido);
    await flushPromises();
    pedir.mockReturnValue(new Promise(() => {}));

    sentido.value = 'devolucion';
    await nextTick();

    expect(opciones.value.tipoDePersona).toBeUndefined();
    expect(pedir).toHaveBeenLastCalledWith('devolucion', '', '');
  });
});
