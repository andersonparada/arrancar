import { describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { guardarConfirmandoLaUnidad } from './confirmacion-de-unidad';

const porConfirmar = new ErrorApi(422, { codigo: 'unidad_de_renta_por_confirmar', mensaje: '¿Es la misma unidad?' });

describe('confirmar la unidad al editar un contrato con renta anotada', () => {
  it('pregunta y vuelve a guardar con la confirmación', async () => {
    const guardar = vi.fn().mockRejectedValueOnce(porConfirmar).mockResolvedValueOnce('guardado');

    await expect(guardarConfirmandoLaUnidad(guardar, async () => true)).resolves.toBe('guardado');
    expect(guardar.mock.calls).toEqual([[{}], [{ confirmarMismaUnidad: true }]]);
  });

  it('si no se confirma, no guarda y deja el error', async () => {
    const guardar = vi.fn().mockRejectedValue(porConfirmar);

    await expect(guardarConfirmandoLaUnidad(guardar, async () => false)).rejects.toBe(porConfirmar);
    expect(guardar).toHaveBeenCalledTimes(1);
  });

  it('otro error no se pregunta', async () => {
    const otro = new ErrorApi(409, { codigo: 'contrato_con_renta_devengada', mensaje: 'No' });
    const confirmar = vi.fn();

    await expect(guardarConfirmandoLaUnidad(() => Promise.reject(otro), confirmar)).rejects.toBe(otro);
    expect(confirmar).not.toHaveBeenCalled();
  });
});
