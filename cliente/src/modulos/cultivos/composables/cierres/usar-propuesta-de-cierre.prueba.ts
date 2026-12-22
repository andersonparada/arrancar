import { nextTick, ref } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Ciclo } from '../../servicios/ciclos.api';
import { cierreNuevo, type EdicionDeCierre } from './edicion-de-cierre';
import { usarPropuestaDeCierre } from './usar-propuesta-de-cierre';

const proponer = vi.hoisted(() => vi.fn());
vi.mock('../../servicios/cierres.api', () => ({ apiCierres: { proponer } }));

const ciclo = ref({ id: 'ci1' } as Ciclo);
const propuesta = { fecha: '2026-11-30', avisos: [], ajustesDeRenta: [], preciosDeReferencia: [] };

beforeEach(() => {
  vi.useFakeTimers();
  proponer.mockReset().mockResolvedValue(propuesta);
});
afterEach(() => vi.useRealTimers());

describe('la propuesta del cierre al abrir la ventana', () => {
  it('pide una sola propuesta aunque abrir reemplace la edición', async () => {
    const edicion = ref<EdicionDeCierre>({ ...cierreNuevo('2026-11-30'), abierta: false });
    const calculo = usarPropuestaDeCierre(ciclo, edicion);

    edicion.value = cierreNuevo('2026-11-30');
    calculo.pedirAlAbrir();
    await nextTick();
    await vi.advanceTimersByTimeAsync(2_000);

    expect(proponer).toHaveBeenCalledTimes(1);
    expect(calculo.calculando.value).toBe(false);
  });

  it('un cambio del operador después de abrir sí recalcula', async () => {
    const edicion = ref<EdicionDeCierre>({ ...cierreNuevo('2026-11-30'), abierta: false });
    const calculo = usarPropuestaDeCierre(ciclo, edicion);
    edicion.value = cierreNuevo('2026-11-30');
    calculo.pedirAlAbrir();
    await nextTick();
    await vi.advanceTimersByTimeAsync(2_000);

    edicion.value.fecha = '2026-11-15';
    await nextTick();
    await vi.advanceTimersByTimeAsync(600);

    expect(proponer).toHaveBeenCalledTimes(2);
  });

  it('reintentar vuelve a pedir la propuesta después de un fallo de la red', async () => {
    proponer.mockRejectedValueOnce(new Error('Sin conexión.'));
    const edicion = ref<EdicionDeCierre>({ ...cierreNuevo('2026-11-30'), abierta: false });
    const calculo = usarPropuestaDeCierre(ciclo, edicion);
    edicion.value = cierreNuevo('2026-11-30');
    calculo.pedirAlAbrir();
    await vi.advanceTimersByTimeAsync(10);
    expect(calculo.falloDeLaPropuesta.value).toBe('Sin conexión.');

    await calculo.pedir();

    expect(calculo.falloDeLaPropuesta.value).toBe('');
    expect(calculo.propuesta.value).not.toBeNull();
  });
});
