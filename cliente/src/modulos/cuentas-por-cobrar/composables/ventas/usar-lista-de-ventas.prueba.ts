import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { apiVentas } from '../../servicios/ventas.api';
import type { VentaEnLista } from '../../servicios/tipos-de-lista-de-ventas';
import { usarListaDeVentas } from './usar-lista-de-ventas';

describe('la lista de ventas cuando la consulta falla', () => {
  it('quita las filas anteriores y deja el mensaje para reintentar', async () => {
    setActivePinia(createPinia());
    const listar = vi.spyOn(apiVentas, 'listar').mockResolvedValue({ filas: [{ id: 'v1' } as VentaEnLista], total: 1 });
    // Sin componente montado Vue solo avisa de que `onMounted` no corre: la carga se llama a mano.
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const lista = usarListaDeVentas();
    await lista.cargar();
    expect(lista.ventas.value).toHaveLength(1);

    listar.mockRejectedValueOnce(new Error('El servidor no responde'));
    await lista.cargar();

    expect(lista.ventas.value).toEqual([]);
    expect(lista.total.value).toBe(0);
    expect(lista.fallo.value).toBe('El servidor no responde');
    vi.restoreAllMocks();
  });
});
