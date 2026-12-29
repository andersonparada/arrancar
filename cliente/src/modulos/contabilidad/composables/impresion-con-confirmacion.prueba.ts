import { describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { imprimirConfirmando } from './impresion-con-confirmacion';

const error = (codigo: string) => new ErrorApi(422, { codigo, mensaje: 'El cierre quedará en folios posteriores.' });
const pidiendoConfirmar = () =>
  vi.fn(async (confirmado: boolean) => {
    if (!confirmado) throw error('confirme_diario_antes_del_cierre');
    return 'impreso';
  });

describe('imprimir con confirmación expresa', () => {
  it('pregunta con el mensaje del servidor y la vuelve a pedir confirmada', async () => {
    const pedir = pidiendoConfirmar();
    const confirmar = vi.fn(async () => true);

    await expect(imprimirConfirmando(pedir, confirmar)).resolves.toBe('impreso');

    expect(confirmar).toHaveBeenCalledWith('El cierre quedará en folios posteriores.');
    expect(pedir).toHaveBeenLastCalledWith(true);
  });

  it('si se dice que no, no se imprime', async () => {
    const pedir = pidiendoConfirmar();

    await expect(imprimirConfirmando(pedir, async () => false)).resolves.toBeNull();

    expect(pedir).toHaveBeenCalledTimes(1);
  });

  it('cualquier otro error sigue su camino sin preguntar', async () => {
    const confirmar = vi.fn(async () => true);
    const pedir = () => Promise.reject(error('meses_ya_impresos'));

    await expect(imprimirConfirmando(pedir, confirmar)).rejects.toMatchObject({ codigo: 'meses_ya_impresos' });

    expect(confirmar).not.toHaveBeenCalled();
  });
});
