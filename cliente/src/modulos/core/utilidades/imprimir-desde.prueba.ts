import { afterEach, describe, expect, it, vi } from 'vitest';
import { imprimirDesde } from './archivos';

/** Un marco de mentira: lo que `imprimirDesde` usa de él. */
function marcoFalso(contentType: string) {
  const imprimir = vi.fn();
  const marco = {
    style: { cssText: '' },
    title: '',
    src: '',
    onload: null as (() => void) | null,
    contentDocument: { contentType },
    contentWindow: { print: imprimir },
    remove: vi.fn(),
  };
  vi.stubGlobal('document', { createElement: () => marco, body: { append: vi.fn() } });
  return { marco, imprimir };
}

describe('imprimir un PDF de la app', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('carga en el marco la dirección del servidor, no un blob:, y la imprime', () => {
    vi.useFakeTimers();
    const { marco, imprimir } = marcoFalso('application/pdf');

    imprimirDesde('/api/factura/pdf?para=imprimir', vi.fn());
    marco.onload!();

    expect(marco.src).toBe('/api/factura/pdf?para=imprimir');
    expect(imprimir).toHaveBeenCalled();
  });

  it('si el servidor responde un error, lo dice y no imprime el mensaje', () => {
    vi.useFakeTimers();
    const { marco, imprimir } = marcoFalso('application/json');
    const fallo = vi.fn();

    imprimirDesde('/api/factura/pdf?para=imprimir', fallo);
    marco.onload!();

    expect(fallo).toHaveBeenCalled();
    expect(imprimir).not.toHaveBeenCalled();
  });
});
