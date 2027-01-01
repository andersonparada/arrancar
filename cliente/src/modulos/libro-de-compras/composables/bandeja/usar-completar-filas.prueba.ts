import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { apiDteRecibidos } from '../../servicios/dte-recibidos.api';
import { filaDte } from './bandeja.soporte';
import { usarCompletarFilas } from './usar-completar-filas';

describe('«Completar» de la bandeja', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dos toques seguidos envían una sola vez', async () => {
    const completar = vi.spyOn(apiDteRecibidos, 'completar').mockResolvedValue({ elementos: [] } as never);
    const ventana = usarCompletarFilas(() => undefined);
    await ventana.abrir([filaDte()]);
    ventana.edicion.value.conceptoId = 'c1';

    const primero = ventana.guardar();
    expect(ventana.enviando.value).toBe(true);
    await Promise.all([primero, ventana.guardar()]);

    expect(completar).toHaveBeenCalledTimes(1);
    expect(ventana.enviando.value).toBe(false);
    completar.mockRestore();
  });
});
