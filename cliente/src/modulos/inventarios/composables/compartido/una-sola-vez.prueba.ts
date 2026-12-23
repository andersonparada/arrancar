import { describe, expect, it, vi } from 'vitest';
import { unaSolaVez } from './una-sola-vez';

describe('una sola vez a la vez', () => {
  it('ignora la segunda llamada mientras la primera no termina y admite la siguiente', async () => {
    let soltar = () => {};
    const accion = vi.fn(() => new Promise<void>((resolver) => (soltar = resolver)));
    const enviar = unaSolaVez(accion);

    const primera = enviar('a');
    await enviar('b');
    expect(accion).toHaveBeenCalledTimes(1);
    soltar();
    await primera;
    void enviar('c');
    expect(accion).toHaveBeenCalledTimes(2);
  });

  it('queda libre aunque la acción falle', async () => {
    const accion = vi.fn().mockRejectedValue(new Error('x'));
    const enviar = unaSolaVez(accion);
    await expect(enviar(1)).rejects.toThrow('x');
    await expect(enviar(2)).rejects.toThrow('x');
    expect(accion).toHaveBeenCalledTimes(2);
  });
});
