import { describe, expect, it } from 'vitest';
import { escenarioDeReportes } from '../../pruebas/dobles-de-reportes.js';
import type { FaltanteEnConteo } from './puertos-de-reportes.js';
import { porcentajeDeFaltante, ReporteDeFaltantesEnConteos } from './reporte-de-faltantes-en-conteos.js';

const faltante = (cambios: Partial<FaltanteEnConteo> = {}): FaltanteEnConteo => ({
  bodegaNombre: 'Vitrina',
  articuloCodigo: 'MOL',
  articuloNombre: 'Molida',
  unidadNombre: 'Libra',
  conteo: { numero: 2, fecha: '2026-03-08' },
  anterior: { numero: 1, fecha: '2026-03-01' },
  vendido: 1_180_000n,
  falto: 25_000n,
  estadoDelAjuste: 'aprobado',
  costo: 5300n,
  ...cambios,
});

const operador = { empresaId: 'e', usuarioId: 'u' } as never;
const filtros = { desde: '2026-03-01', hasta: '2026-03-31' };
const vista = { verCostos: true, veTodasLasBodegas: true };

describe('Lo que faltó en los conteos', () => {
  it('dice el porcentaje de lo que faltó sobre lo vendido, o por qué no lo hay', () => {
    expect(porcentajeDeFaltante(faltante())).toBe('2.12 %');
    expect(porcentajeDeFaltante(faltante({ anterior: null }))).toBe('Sin conteo anterior');
    expect(porcentajeDeFaltante(faltante({ vendido: 0n }))).toBe('Sin ventas');
  });

  it('arma una fila por conteo y artículo; sin ver costos no manda ningún monto', async () => {
    const { dependencias, lecturas } = escenarioDeReportes();
    lecturas.faltantes = [faltante()];
    const reporte = await new ReporteDeFaltantesEnConteos(dependencias).ejecutar(operador, filtros, vista);
    const sinCostos = await new ReporteDeFaltantesEnConteos(dependencias).ejecutar(operador, filtros, {
      ...vista,
      verCostos: false,
    });

    expect(reporte.filas[0]!.celdas).toMatchObject({ vendido: '118.0000', falto: '2.5000', costo: '53.00' });
    expect(sinCostos.filas[0]!.celdas).not.toHaveProperty('costo');
    expect(sinCostos.columnas.map((columna) => columna.clave)).not.toContain('costo');
  });
});
