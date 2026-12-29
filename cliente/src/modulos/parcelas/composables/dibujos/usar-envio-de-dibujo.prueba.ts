import { effectScope, shallowRef } from 'vue';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiDibujos, type NuevoDibujo } from '../../servicios/dibujos.api';
import { SIN_ENVIAR, usarEnvioDeDibujo } from './usar-envio-de-dibujo';

const DIBUJO = { claveDeIdempotencia: 'k' } as NuevoDibujo;
const SIN_RED = new TypeError('sin red');

function preparar() {
  const caminata = shallowRef({ version: 1 });
  const avisos = { alGuardar: vi.fn(), alGuardarAnterior: vi.fn() };
  const envio = effectScope().run(() => usarEnvioDeDibujo('p', caminata, avisos))!;
  const cambiar = () => (caminata.value = { version: caminata.value.version + 1 });
  return { envio, avisos, cambiar };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.spyOn(apiDibujos, 'hayServidor').mockResolvedValue(true);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('envío del dibujo', () => {
  it('sin señal reintenta solo y al llegar avisa una vez', async () => {
    const registrar = vi
      .spyOn(apiDibujos, 'registrar')
      .mockRejectedValueOnce(SIN_RED)
      .mockResolvedValue({} as never);
    const { envio, avisos } = preparar();
    await envio.enviar(DIBUJO);
    expect(envio.problema.value).toBe(SIN_ENVIAR);

    await vi.advanceTimersByTimeAsync(90_000);
    expect(registrar).toHaveBeenCalledTimes(2);
    expect(avisos.alGuardar).toHaveBeenCalledTimes(1);
  });

  it('al cambiar o descartar la caminata ya no manda la versión vieja', async () => {
    const registrar = vi.spyOn(apiDibujos, 'registrar').mockRejectedValue(SIN_RED);
    const { envio, avisos, cambiar } = preparar();
    await envio.enviar(DIBUJO);
    cambiar();
    await vi.advanceTimersByTimeAsync(90_000);

    expect(registrar).toHaveBeenCalledTimes(1);
    expect(envio.problema.value).toBeNull();
    expect(avisos.alGuardar).not.toHaveBeenCalled();
  });

  it('si la respuesta llega después del cambio, no borra lo que hay en pantalla', async () => {
    let responder = () => {};
    vi.spyOn(apiDibujos, 'registrar').mockImplementation(
      () => new Promise((resolver) => (responder = () => resolver({} as never))),
    );
    const { envio, avisos, cambiar } = preparar();
    const enCurso = envio.enviar(DIBUJO);
    cambiar();
    expect(envio.enviando.value).toBe(false);
    responder();
    await enCurso;

    expect(avisos.alGuardar).not.toHaveBeenCalled();
    expect(avisos.alGuardarAnterior).toHaveBeenCalledTimes(1);
  });
});
