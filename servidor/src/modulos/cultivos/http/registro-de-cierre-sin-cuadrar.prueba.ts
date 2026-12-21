import { describe, expect, it, vi } from 'vitest';
import { CierreSinCuadrar } from '../dominio/errores-de-liquidacion.js';
import { registrandoCierreSinCuadrar } from './registro-de-cierre-sin-cuadrar.js';

const entrada = { empresaId: 'empresa-1', cicloId: 'ciclo-1' };

describe('registrandoCierreSinCuadrar', () => {
  it('registra en nivel error solo el ciclo, la empresa y el código, y deja pasar el error', async () => {
    const registro = { error: vi.fn() };
    const error = new CierreSinCuadrar('ciclo-1');
    await expect(registrandoCierreSinCuadrar(registro, entrada, () => Promise.reject(error))).rejects.toBe(error);
    expect(registro.error).toHaveBeenCalledTimes(1);
    const [datos] = registro.error.mock.calls[0]!;
    expect(datos).toEqual({ empresaId: 'empresa-1', cicloId: 'ciclo-1', codigo: 'cierre_sin_cuadrar' });
  });

  it('no registra otros errores ni los cierres que salen bien', async () => {
    const registro = { error: vi.fn() };
    await expect(registrandoCierreSinCuadrar(registro, entrada, async () => 'listo')).resolves.toBe('listo');
    await expect(
      registrandoCierreSinCuadrar(registro, entrada, () => Promise.reject(new Error('otro'))),
    ).rejects.toThrow('otro');
    expect(registro.error).not.toHaveBeenCalled();
  });
});
