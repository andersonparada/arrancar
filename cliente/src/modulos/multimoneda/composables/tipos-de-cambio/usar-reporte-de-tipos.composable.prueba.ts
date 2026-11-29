import { nextTick, reactive } from 'vue';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const almacen = reactive({ catalogo: [] as unknown[], errorDeCarga: '', cargar: vi.fn() });
const reporte = vi.fn();

const alMontar: Array<() => unknown> = [];
vi.mock('vue', async (original) => ({
  ...(await original<Record<string, unknown>>()),
  onMounted: (fn: () => unknown) => void alMontar.push(fn),
}));
vi.mock('@/modulos/core/almacenes/monedas', () => ({ usarMonedas: () => almacen }));
vi.mock('../../servicios/tipos-de-cambio.api', () => ({ apiReporteDeTiposDeCambio: { reporte } }));

const { usarReporteDeTipos } = await import('./usar-reporte-de-tipos');

const moneda = (codigo: string) => ({ codigo, nombre: codigo, activa: true });
const esperar = async () => {
  for (let i = 0; i < 5; i++) await nextTick();
};

function montar() {
  alMontar.length = 0;
  const uso = usarReporteDeTipos();
  void alMontar[0]?.();
  return uso;
}

describe('usarReporteDeTipos', () => {
  beforeEach(() => {
    reporte.mockReset();
    almacen.catalogo = [];
    almacen.errorDeCarga = '';
    almacen.cargar = vi.fn(async () => undefined);
  });

  it('si el catálogo falla muestra el error del almacén y reintentar lo vuelve a pedir', async () => {
    almacen.cargar = vi.fn(async () => {
      almacen.errorDeCarga = 'Sin red';
    });
    const uso = montar();
    await esperar();
    expect(uso.errorDelCatalogo.value).toBe('Sin red');
    almacen.cargar = vi.fn(async () => {
      almacen.errorDeCarga = '';
      almacen.catalogo = [moneda('USD')];
    });
    reporte.mockResolvedValue({ moneda: 'USD', desde: '', hasta: '', fuente: 'x', filas: [] });
    await uso.reintentar();
    await esperar();
    expect(uso.errorDelCatalogo.value).toBe('');
    expect(uso.filtros.moneda).toBe('USD');
  });

  it('reintentar tras un error de consulta conserva la moneda elegida', async () => {
    almacen.catalogo = [moneda('EUR'), moneda('USD')];
    reporte.mockResolvedValue({ moneda: 'USD', desde: '', hasta: '', fuente: 'x', filas: [] });
    const uso = montar();
    await esperar();
    reporte.mockRejectedValueOnce(new Error('Falló'));
    uso.filtros.moneda = 'EUR';
    await esperar();
    expect(uso.errorDeConsulta.value).toBe('Falló');
    await uso.reintentar();
    expect(uso.filtros.moneda).toBe('EUR');
    expect(reporte).toHaveBeenLastCalledWith(expect.objectContaining({ moneda: 'EUR' }));
    expect(uso.errorDeConsulta.value).toBe('');
  });
});
