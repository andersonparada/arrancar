import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiDteRecibidos } from '../../servicios/dte-recibidos.api';
import { usarVacioDePendientes } from './usar-vacio-de-pendientes';

async function titulo(total: number): Promise<string> {
  vi.spyOn(apiDteRecibidos, 'listar').mockResolvedValue({ total } as never);
  const vacio = usarVacioDePendientes('pendiente');
  await new Promise((listo) => setTimeout(listo));
  return vacio.value.titulo;
}

afterEach(() => vi.restoreAllMocks());

describe('la bandeja sin pendientes', () => {
  it('con DTE ya cargados dice que no queda nada por registrar', async () => {
    expect(await titulo(3)).toBe('No hay DTE pendientes de registrar');
  });

  it('solo si nunca se cargó ninguno invita a cargarlos', async () => {
    expect(await titulo(0)).toContain('Todavía no hay DTE');
  });
});
