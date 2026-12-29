import { describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { DatosDeMedicion } from '../../servicios/parcelas.api';
import { registrarConfirmando } from './registrar-con-confirmacion';

const datos = { fuente: 'gps' } as DatosDeMedicion;
const reemplaza = new ErrorApi(409, { codigo: 'medicion_reemplaza_plano', mensaje: 'x' });

describe('registrar con confirmación', () => {
  it('sin choque registra una vez y no pregunta', async () => {
    const registrar = vi.fn().mockResolvedValue(null);
    const confirmar = vi.fn();

    await expect(registrarConfirmando(datos, { registrar, confirmar })).resolves.toBe(true);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('confirmado, repite con la confirmación; si no, no registra', async () => {
    const registrar = vi.fn().mockRejectedValueOnce(reemplaza).mockResolvedValue(null);
    await expect(registrarConfirmando(datos, { registrar, confirmar: async () => true })).resolves.toBe(true);
    expect(registrar).toHaveBeenLastCalledWith({ ...datos, confirmaReemplazo: true });

    const otra = vi.fn().mockRejectedValue(reemplaza);
    await expect(registrarConfirmando(datos, { registrar: otra, confirmar: async () => false })).resolves.toBe(false);
    expect(otra).toHaveBeenCalledTimes(1);
  });

  it('otros errores salen tal cual', async () => {
    const registrar = vi.fn().mockRejectedValue(new ErrorApi(422, { codigo: 'otro', mensaje: 'x' }));

    await expect(registrarConfirmando(datos, { registrar, confirmar: async () => true })).rejects.toThrow(ErrorApi);
  });
});
