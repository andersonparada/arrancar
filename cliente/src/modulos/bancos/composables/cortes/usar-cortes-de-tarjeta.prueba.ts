import { ref } from 'vue';
import { describe, expect, it, vi } from 'vitest';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import { usarCortesDeTarjeta } from './usar-cortes-de-tarjeta';

const listar = vi.fn();
vi.mock('../../servicios/cortes-de-tarjeta.api', () => ({
  apiCortesDeTarjeta: { listar: (id: string) => listar(id) },
}));
vi.mock('@/modulos/core/almacenes/avisos', () => ({ usarAvisos: () => ({ exito: vi.fn(), error: vi.fn() }) }));

const tarjeta = ref({ id: 'c-1', tipo: 'tarjeta_de_credito' } as CuentaBancaria);

describe('usarCortesDeTarjeta', () => {
  it('si la lista falla marca el fallo y no lo confunde con una lista vacía', async () => {
    listar.mockRejectedValueOnce(new Error('sin red'));
    const { cargar, fallo, cortes } = usarCortesDeTarjeta(tarjeta, async () => undefined);
    await cargar();
    expect(fallo.value).toBe(true);
    expect(cortes.value).toEqual([]);
  });

  it('al reintentar con éxito el fallo se quita', async () => {
    listar.mockRejectedValueOnce(new Error('sin red')).mockResolvedValueOnce([]);
    const { cargar, fallo } = usarCortesDeTarjeta(tarjeta, async () => undefined);
    await cargar();
    await cargar();
    expect(fallo.value).toBe(false);
  });
});
