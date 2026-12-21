import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('vue', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  onMounted: (alMontar: () => void) => alMontar(),
  onUnmounted: () => undefined,
}));
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({ error: vi.fn(), exito: vi.fn() }) }));
const obtener = vi.fn(async () => ({ protecciones: [], lactancia: null }));
vi.mock('../../servicios/proteccion-de-maternidad.api', () => ({ apiProteccionDeMaternidad: { obtener } }));

const { usarProteccionDeMaternidad } = await import('./usar-proteccion-de-maternidad');

describe('la sección «Embarazo y lactancia» de la ficha', () => {
  beforeEach(() => obtener.mockClear());

  it('al montar la ficha no pide nada a la API: va plegada', async () => {
    const seccion = usarProteccionDeMaternidad('t1', true);
    await Promise.resolve();

    expect(seccion.desplegada.value).toBe(false);
    expect(obtener).not.toHaveBeenCalled();
  });

  it('pide los datos solo al desplegarla, y al plegarla los descarta sin volver a pedirlos', async () => {
    const seccion = usarProteccionDeMaternidad('t1', true);

    await seccion.alternar();
    expect(obtener).toHaveBeenCalledTimes(1);
    expect(seccion.desplegada.value).toBe(true);

    await seccion.alternar();
    expect(seccion.desplegada.value).toBe(false);
    expect(seccion.protecciones.value).toEqual([]);
    expect(obtener).toHaveBeenCalledTimes(1);
  });

  it('otra ficha parte plegada: no recuerda que estaba abierta', async () => {
    await usarProteccionDeMaternidad('t1', true).alternar();
    obtener.mockClear();

    const otra = usarProteccionDeMaternidad('t2', true);
    await Promise.resolve();

    expect(otra.desplegada.value).toBe(false);
    expect(obtener).not.toHaveBeenCalled();
  });
});
