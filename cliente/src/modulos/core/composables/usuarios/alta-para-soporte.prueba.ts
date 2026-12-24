import { describe, expect, it, vi } from 'vitest';
import { ErrorApi } from '../../servicios/cliente-http';
import { apiUsuarios } from '../../servicios/usuarios.api';
import { recargandoSiTerminoElAlta, traerAltaParaSoporte } from './alta-para-soporte';

const rechazo = (codigo: string) => new ErrorApi(403, { codigo, mensaje: 'No.' });

describe('el alta para soporte', () => {
  it('quien no es soporte no la pregunta', async () => {
    const consulta = vi.spyOn(apiUsuarios, 'altaDeLaCuenta');

    expect(await traerAltaParaSoporte(false)).toBeNull();
    expect(consulta).not.toHaveBeenCalled();
  });

  it('recarga solo si el servidor niega porque el alta terminó, y el error sigue su curso', async () => {
    const recargar = vi.fn();
    const negada = rechazo('soporte_solo_recupera_al_propietario');

    await expect(recargandoSiTerminoElAlta(() => Promise.reject(negada), recargar)()).rejects.toBe(negada);
    await expect(recargandoSiTerminoElAlta(() => Promise.reject(rechazo('otro')), recargar)()).rejects.toThrow();

    expect(recargar).toHaveBeenCalledOnce();
  });
});
