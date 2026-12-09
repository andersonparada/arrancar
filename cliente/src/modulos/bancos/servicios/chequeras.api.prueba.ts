import { describe, expect, it, vi } from 'vitest';
import type { ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { ApiChequeras } from './chequeras.api';

describe('el formato de una chequera', () => {
  it('confirma la prueba con la huella de la hoja impresa', async () => {
    const crear = vi.fn().mockResolvedValue({});
    await new ApiChequeras({ crear } as unknown as ClienteHttp).marcarProbado('c1', 'v1:abc');
    expect(crear).toHaveBeenCalledWith('/bancos/chequeras/c1/probado', { huella: 'v1:abc' });
  });

  it('manda el ajuste fino junto con el formato', async () => {
    const modificar = vi.fn().mockResolvedValue({});
    const cuerpo = { formatoDeChequeId: 'f1', plantillaDeCheque: null, ajuste: { desplazamiento: { xMm: 1 } } };
    await new ApiChequeras({ modificar } as unknown as ClienteHttp).asignarFormato('c1', cuerpo);
    expect(modificar).toHaveBeenCalledWith('/bancos/chequeras/c1/formato', cuerpo);
  });

  it('pide las tres capas y la hoja de prueba de la chequera', async () => {
    const obtener = vi.fn().mockResolvedValue({});
    const api = new ApiChequeras({ obtener } as unknown as ClienteHttp);
    await api.formato('c1');
    await api.prueba('c1');
    expect(obtener).toHaveBeenNthCalledWith(1, '/bancos/chequeras/c1/formato');
    expect(obtener).toHaveBeenNthCalledWith(2, '/bancos/chequeras/c1/prueba');
  });
});
