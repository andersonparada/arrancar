import { describe, expect, it, vi } from 'vitest';

vi.mock('vue', async (original) => ({ ...(await original<Record<string, unknown>>()), onMounted: () => undefined }));
const error = vi.fn();
vi.mock('../almacenes/avisos', () => ({ usarAvisos: () => ({ error }) }));

const { usarCarga } = await import('./usar-carga');

describe('usarCarga y el fallo de la carga', () => {
  it('si el servidor falla, avisa, deja los datos iniciales y marca el fallo; al reintentar con éxito lo quita', async () => {
    let intento = 0;
    const { datos, cargando, fallo, cargar } = usarCarga(
      async () => {
        intento += 1;
        if (intento === 1) throw new Error('El cierre no se encontró');
        return ['marzo'];
      },
      [] as string[],
      'No se pudo.',
    );

    await cargar();
    expect(fallo.value).toBe(true);
    expect(cargando.value).toBe(false);
    expect(datos.value).toEqual([]);
    expect(error).toHaveBeenCalledWith('El cierre no se encontró');

    await cargar();
    expect(fallo.value).toBe(false);
    expect(datos.value).toEqual(['marzo']);
  });
});
