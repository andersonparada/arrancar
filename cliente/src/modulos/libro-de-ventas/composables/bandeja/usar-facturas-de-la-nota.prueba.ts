import { nextTick, ref } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { filaDte } from './bandeja.soporte';
import { documentoEnLista } from '../documentos/documentos.soporte';
import { usarFacturasDeLaNota } from './usar-facturas-de-la-nota';

const listar = vi.hoisted(() => vi.fn());
vi.mock('../../servicios/documentos.api', () => ({ apiDocumentos: { listar } }));

const pagina = (cantidad: number, total = cantidad) => ({
  elementos: Array.from({ length: cantidad }, (_, i) => documentoEnLista({ id: `f${i}` })),
  total,
});

describe('facturas de la nota en la bandeja', () => {
  beforeEach(() => listar.mockReset());

  it('busca por serie o número en el servidor y no solo en la primera página', async () => {
    listar.mockResolvedValue(pagina(1));
    const { facturas, buscar, abrir } = usarFacturasDeLaNota(() => null);
    await abrir(filaDte({ tipoDte: 'NCRE' }));
    vi.useFakeTimers();
    buscar('A-77');
    await vi.advanceTimersByTimeAsync(400);
    vi.useRealTimers();
    expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({ clienteId: 'c1', texto: 'A-77' }));
    expect(facturas.fallo).toBe(false);
  });

  it('si la lectura falla lo dice y permite reintentar', async () => {
    listar.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce(pagina(2));
    const { facturas, buscar, abrir } = usarFacturasDeLaNota(() => null);
    await abrir(filaDte({ tipoDte: 'NCRE' }));
    expect(facturas.fallo).toBe(true);
    buscar('');
    await vi.waitFor(() => expect(facturas.fallo).toBe(false));
    expect(facturas.elementos).toHaveLength(2);
  });

  it('sin cliente ni consumidor final no lee nada', async () => {
    const { abrir } = usarFacturasDeLaNota(() => null);
    await abrir(filaDte({ tipoDte: 'NCRE', borrador: { ...filaDte().borrador, clienteId: null }, propuesta: null }));
    expect(listar).not.toHaveBeenCalled();
  });

  it('sin cliente dice que escoja el cliente, no que busca consumidor final', async () => {
    const { ayuda, abrir } = usarFacturasDeLaNota(() => null);
    const nota = filaDte({ tipoDte: 'NCRE', tipoDeIdentificacion: 'cui', propuesta: null });
    await abrir(nota);
    expect(ayuda.value).toBe('Escoja primero el cliente.');
  });

  it('al escoger otro cliente en la ventana vuelve a buscar con el cliente nuevo', async () => {
    listar.mockResolvedValue(pagina(1));
    const escogido = ref<string | null>(null);
    const { abrir } = usarFacturasDeLaNota(
      () => null,
      () => escogido.value,
    );
    await abrir(filaDte({ tipoDte: 'NCRE', tipoDeIdentificacion: 'cui', propuesta: null }));
    expect(listar).not.toHaveBeenCalled();
    escogido.value = 'c9';
    await nextTick();
    await vi.waitFor(() => expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({ clienteId: 'c9' })));
    escogido.value = 'c8';
    await nextTick();
    await vi.waitFor(() => expect(listar).toHaveBeenLastCalledWith(expect.objectContaining({ clienteId: 'c8' })));
  });
});
