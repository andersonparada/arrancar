import { describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import type { DatosTransferencia } from '../../servicios/transferencias.api';
import { CODIGO_DE_DIFERENCIA, crearConfirmandoLaDiferencia } from './crear-confirmando-la-diferencia';

const datos = { cuentaOrigenId: 'a', cuentaDestinoId: 'b', fecha: '2026-12-01', monto: '100' } as DatosTransferencia;
const advertencia = () =>
  new ErrorApi(422, { codigo: CODIGO_DE_DIFERENCIA, mensaje: 'Lo escrito se aleja 4.1 % de la referencia.' });

describe('crear una transferencia confirmando la diferencia', () => {
  it('la crea de una vez si el servidor no advierte nada', async () => {
    const crear = vi.fn().mockResolvedValue({});
    const confirmar = vi.fn();
    expect(await crearConfirmandoLaDiferencia({ datos, crear, confirmar })).toBe(true);
    expect(crear).toHaveBeenCalledTimes(1);
    expect(confirmar).not.toHaveBeenCalled();
  });

  it('muestra el mensaje del servidor y la crea con la confirmación si el usuario acepta', async () => {
    const crear = vi.fn().mockRejectedValueOnce(advertencia()).mockResolvedValueOnce({});
    const confirmar = vi.fn().mockResolvedValue(true);
    expect(await crearConfirmandoLaDiferencia({ datos, crear, confirmar })).toBe(true);
    expect(confirmar).toHaveBeenCalledWith('Lo escrito se aleja 4.1 % de la referencia.');
    expect(crear).toHaveBeenLastCalledWith({ ...datos, confirmarDiferencia: true });
  });

  it('no crea nada si el usuario prefiere revisar los montos', async () => {
    const crear = vi.fn().mockRejectedValueOnce(advertencia());
    const confirmar = vi.fn().mockResolvedValue(false);
    expect(await crearConfirmandoLaDiferencia({ datos, crear, confirmar })).toBe(false);
    expect(crear).toHaveBeenCalledTimes(1);
  });

  it('deja pasar cualquier otro error', async () => {
    const otro = new ErrorApi(409, { codigo: 'otro', mensaje: 'Otro problema.' });
    const crear = vi.fn().mockRejectedValue(otro);
    await expect(crearConfirmandoLaDiferencia({ datos, crear, confirmar: vi.fn() })).rejects.toBe(otro);
  });
});
