import { beforeEach, describe, expect, it, vi } from 'vitest';

const exito = vi.fn();
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({ exito, cerrarErrores: vi.fn() }) }));
vi.mock('../../servicios/conciliaciones.api', () => ({
  apiConciliaciones: { eliminar: vi.fn().mockResolvedValue(undefined) },
}));

import { usarEliminacionDeConciliacion } from './usar-eliminacion-de-conciliacion';

describe('usarEliminacionDeConciliacion', () => {
  beforeEach(() => exito.mockClear());

  it('al eliminar recarga y avisa del corte si la cuenta es tarjeta', async () => {
    const recargar = vi.fn().mockResolvedValue(undefined);
    const e = usarEliminacionDeConciliacion(recargar, () => true);
    e.abrir('c1');
    await e.confirmar();
    expect(recargar).toHaveBeenCalledOnce();
    expect(exito).toHaveBeenCalledWith(expect.stringContaining('corte'));
  });

  it('avisa del mes si no es tarjeta', async () => {
    const e = usarEliminacionDeConciliacion(vi.fn().mockResolvedValue(undefined));
    e.abrir('c1');
    await e.confirmar();
    expect(exito).toHaveBeenCalledWith(expect.stringContaining('mes'));
  });
});
