import { describe, expect, it, vi } from 'vitest';
import type { ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { ApiNovedades } from './novedades.api';

describe('el Excel de pagos de aguinaldo y Bono 14 de una planilla', () => {
  const descargar = vi.fn().mockResolvedValue({});
  const subir = vi.fn().mockResolvedValue({});
  const api = new ApiNovedades({ descargar, subir } as unknown as ClienteHttp);
  const excel = api.intercambioDeLaPlanilla('p-1');

  it('exporta todos los pagos, pero baja la plantilla e importa por la planilla de la ficha', async () => {
    await excel.exportar();
    await excel.plantilla();
    await excel.importar(new File(['x'], 'pagos.xlsx'), true);

    expect(descargar).toHaveBeenNthCalledWith(1, '/planilla/novedades/exportar', undefined);
    expect(descargar).toHaveBeenNthCalledWith(2, '/planilla/planillas/p-1/novedades-excel/plantilla');
    expect(subir).toHaveBeenCalledWith('/planilla/planillas/p-1/novedades-excel/importar', expect.any(File), {
      ensayo: true,
    });
  });
});
