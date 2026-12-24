import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClienteHttp } from './cliente-http';

afterEach(() => vi.unstubAllGlobals());

/** Un servidor que no contesta: solo termina si se corta la petición. */
const colgado = (_url: string, { signal }: RequestInit) =>
  new Promise<Response>((_bien, mal) => signal?.addEventListener('abort', () => mal(signal.reason)));

describe('el límite de tiempo de una petición', () => {
  it('al vencer se trata como una falta de conexión', async () => {
    vi.stubGlobal('fetch', colgado);

    const envio = new ClienteHttp().crear('/algo', {}, { limiteMs: 20 });

    await expect(envio).rejects.toMatchObject({ estado: 0, codigo: 'sin_conexion' });
  });

  it('una respuesta cortada a medias no se toma por buena', async () => {
    const json = () => Promise.reject(new DOMException('Se agotó el tiempo', 'TimeoutError'));
    vi.stubGlobal('fetch', () => Promise.resolve({ ok: true, status: 200, json }));

    const envio = new ClienteHttp().reemplazar('/algo', {}, { limiteMs: 20 });

    await expect(envio).rejects.toMatchObject({ estado: 0 });
  });
});
