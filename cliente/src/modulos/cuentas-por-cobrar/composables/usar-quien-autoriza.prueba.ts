import { afterEach, describe, expect, it, vi } from 'vitest';
import { effectScope, nextTick, ref } from 'vue';
import { apiAutorizaciones } from '../servicios/autorizaciones.api';
import { estaBloqueada, usarQuienAutoriza, type PreguntaDeQuienAutoriza } from './usar-quien-autoriza';

const respondido = () => new Promise((listo) => setTimeout(listo));

describe('usarQuienAutoriza', () => {
  afterEach(() => vi.restoreAllMocks());

  it('pregunta al cambiar la pregunta y deja el texto del servidor', async () => {
    const consulta = vi.spyOn(apiAutorizaciones, 'quienAutoriza').mockResolvedValue({ caso: 'sola', texto: 'Sola.' });
    const pregunta = ref<PreguntaDeQuienAutoriza | null>(null);
    const quien = effectScope().run(() => usarQuienAutoriza(() => pregunta.value))!;
    expect(consulta).not.toHaveBeenCalled();

    pregunta.value = { cajaId: 'c', accion: 'retiro' };
    await nextTick();
    await respondido();

    expect(consulta).toHaveBeenCalledWith('c', 'retiro');
    expect(quien.value).toEqual({ caso: 'sola', texto: 'Sola.' });
  });

  it('si la consulta falla no dice nada, y la ventana usa su texto general', async () => {
    vi.spyOn(apiAutorizaciones, 'quienAutoriza').mockRejectedValue(new Error('sin red'));
    const quien = effectScope().run(() => usarQuienAutoriza(() => ({ cajaId: 'c', accion: 'retiro' })))!;

    await respondido();

    expect(quien.value).toBeNull();
  });

  it('solo bloqueada deja de pedir usuario y contraseña', () => {
    expect(estaBloqueada({ caso: 'bloqueada', texto: '' })).toBe(true);
    expect(estaBloqueada({ caso: 'sola', texto: '' })).toBe(false);
    expect(estaBloqueada(null)).toBe(false);
  });
});
