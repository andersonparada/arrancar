import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiReproduccion, type DatosDeServicio } from '../../servicios/reproduccion.api';
import { enviarServicio } from './envio-de-servicio';

const datos = { hembraId: 'c1', fecha: '2026-02-02' } as DatosDeServicio;
const mismoCelo = () => new ErrorApi(409, { codigo: 'mismo_celo', mensaje: 'Ya tiene un servicio el 2026-02-01.' });

async function responder(aceptado: boolean) {
  const registrar = vi
    .spyOn(apiReproduccion, 'registrarServicio')
    .mockRejectedValueOnce(mismoCelo())
    .mockResolvedValue({ servicio: {} as never, repetido: false });
  const avisos = usarAvisos();
  const envio = enviarServicio(datos);
  await vi.waitFor(() => expect(avisos.confirmacion).not.toBeNull());
  avisos.responderConfirmacion(aceptado);
  return { resultado: await envio, registrar };
}

describe('servicio de una cerda con otro a pocos días', () => {
  beforeEach(() => {
    setActivePinia(createPinia());
    vi.restoreAllMocks();
  });

  it('si es el mismo celo no se anota nada', async () => {
    const { resultado, registrar } = await responder(false);
    expect(resultado).toBeNull();
    expect(registrar).toHaveBeenCalledTimes(1);
  });

  it('si es otro celo se manda confirmado', async () => {
    const { resultado, registrar } = await responder(true);
    expect(resultado).not.toBeNull();
    expect(registrar).toHaveBeenLastCalledWith({ ...datos, otroCelo: true });
  });
});
