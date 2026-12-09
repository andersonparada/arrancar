import { describe, expect, it, vi } from 'vitest';
import type { ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { ApiFormatosDeCheque } from './formatos-de-cheque.api';

describe('marcar un formato como probado', () => {
  it('manda la huella de la hoja impresa en el cuerpo', async () => {
    const crear = vi.fn().mockResolvedValue({});
    const api = new ApiFormatosDeCheque({ crear } as unknown as ClienteHttp);
    await api.marcarProbado('f1', 'abc123');
    expect(crear).toHaveBeenCalledWith('/bancos/formatos-de-cheque/f1/probado', { huella: 'abc123' });
  });
});

describe('adoptar la versión nueva de la base', () => {
  it('manda la versión elegida en el cuerpo', async () => {
    const crear = vi.fn().mockResolvedValue({});
    const api = new ApiFormatosDeCheque({ crear } as unknown as ClienteHttp);
    await api.adoptar('f1', 3);
    expect(crear).toHaveBeenCalledWith('/bancos/formatos-de-cheque/f1/adoptar', { version: 3 });
  });
});
