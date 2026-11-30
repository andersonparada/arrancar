import type * as Vue from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

const alDesmontar: (() => void)[] = [];
vi.mock('vue', async (importarOriginal) => ({
  ...(await importarOriginal<typeof Vue>()),
  onBeforeUnmount: (funcion: () => void) => alDesmontar.push(funcion),
}));

import { usarLectorDeCodigos } from './usar-lector-de-codigos';

afterEach(() => {
  alDesmontar.length = 0;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('usarLectorDeCodigos', () => {
  it('si la pantalla se desmonta mientras llega el permiso, suelta la cámara y no deja el intervalo', async () => {
    const pista = { stop: vi.fn() };
    let darPermiso!: (corriente: unknown) => void;
    const permiso = new Promise((resolver) => (darPermiso = resolver));
    vi.stubGlobal('BarcodeDetector', class {});
    vi.stubGlobal('navigator', { mediaDevices: { getUserMedia: () => permiso } });
    const lector = usarLectorDeCodigos(() => undefined);
    lector.video.value = { play: () => Promise.resolve(), readyState: 4 } as unknown as HTMLVideoElement;

    const encendiendo = lector.encender();
    alDesmontar.forEach((funcion) => funcion());
    darPermiso({ getTracks: () => [pista] });
    await encendiendo;

    expect(pista.stop).toHaveBeenCalledTimes(1);
    expect(lector.encendido.value).toBe(false);
  });
});
