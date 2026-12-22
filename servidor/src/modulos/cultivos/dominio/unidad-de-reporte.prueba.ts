import { describe, expect, it } from 'vitest';
import { unidadDeReporte } from './unidad-de-reporte.js';

const factores = { metrosPorVara: 0.8359, varasCuadradasPorManzana: 10000, varasCuadradasPorCaballeria: 640000 };

describe('unidadDeReporte', () => {
  it('la manzana mide sus varas cuadradas por los m² de una vara cuadrada', () => {
    const manzana = unidadDeReporte('manzana', factores, 25);

    expect(manzana).toMatchObject({ nombre: 'manzana', abreviatura: 'mz', esHectarea: false });
    expect(manzana.m2PorUnidad).toBe('6987.288100');
  });

  it('la hectárea son 10,000 m² y se marca como tal', () => {
    expect(unidadDeReporte('hectarea', factores, 25)).toMatchObject({ m2PorUnidad: '10000.000000', esHectarea: true });
  });

  it('la cuerda usa las varas por lado de la empresa', () => {
    expect(unidadDeReporte('cuerda', factores, 25).m2PorUnidad).toBe('436.705506');
    expect(unidadDeReporte('cuerda', factores, 40).m2PorUnidad).toBe('1117.966096');
  });

  it('los m² miden un metro cuadrado', () => {
    expect(unidadDeReporte('m2', factores, 25)).toMatchObject({ m2PorUnidad: '1.000000', abreviatura: 'm²' });
  });
});
