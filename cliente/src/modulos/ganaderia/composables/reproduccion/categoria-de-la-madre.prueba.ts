import { createPinia, setActivePinia } from 'pinia';
import { describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { proponerCategoriaDeLaMadre } from './categoria-de-la-madre';

describe('pasar a la madre de categoría', () => {
  it('la pregunta escribe la fecha como se lee', async () => {
    setActivePinia(createPinia());
    vi.spyOn(usarSesion(), 'puede').mockReturnValue(true);
    const confirmar = vi.spyOn(usarAvisos(), 'confirmar').mockResolvedValue(false);

    await proponerCategoriaDeLaMadre('c1', '2027-02-02', 'cerda');

    expect(confirmar.mock.calls[0]![0].mensaje).toContain('desde el 02/02/2027');
  });
});
