import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { apiCuadre, type CuadreConLaSat } from '../../servicios/cuadre.api';
import { usarCuadre } from './usar-cuadre';

const cuadreDe = (periodo: string) => ({ periodo, cuadra: true }) as unknown as CuadreConLaSat;
const esperar = () => new Promise((resolver) => setTimeout(resolver, 0));

function pendiente<T>() {
  let resolver!: (valor: T) => void;
  let rechazar!: (error: Error) => void;
  const promesa = new Promise<T>((alResolver, alRechazar) => {
    resolver = alResolver;
    rechazar = alRechazar;
  });
  return { promesa, resolver, rechazar };
}

beforeEach(() => {
  setActivePinia(createPinia());
  vi.restoreAllMocks();
});

describe('usarCuadre', () => {
  it('si falla el mes nuevo no deja el cuadre del mes anterior', async () => {
    vi.spyOn(apiCuadre, 'obtener')
      .mockResolvedValueOnce(cuadreDe('2026-10-01'))
      .mockRejectedValueOnce(new Error('caído'));
    const { periodo, cuadre, fallo } = usarCuadre();
    await esperar();
    expect(cuadre.value?.periodo).toBe('2026-10-01');

    periodo.value = '2026-09';
    await nextTick();
    await esperar();

    expect(cuadre.value).toBeNull();
    expect(fallo.value).toBe(true);
  });

  it('descarta la respuesta lenta de un mes que ya no es el pedido', async () => {
    const lenta = pendiente<CuadreConLaSat>();
    vi.spyOn(apiCuadre, 'obtener').mockReturnValueOnce(lenta.promesa).mockResolvedValueOnce(cuadreDe('2026-09-01'));
    const { periodo, cuadre, cargando } = usarCuadre();

    periodo.value = '2026-09';
    await nextTick();
    await esperar();
    lenta.resolver(cuadreDe('2026-10-01'));
    await esperar();

    expect(cuadre.value?.periodo).toBe('2026-09-01');
    expect(cargando.value).toBe(false);
  });
});
