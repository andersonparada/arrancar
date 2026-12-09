import { describe, expect, it } from 'vitest';
import type { DatosDeInsumoRegistrados } from '../../servicios/datos-de-insumos.api';
import type { ExistenciaParaAplicar } from '../../servicios/referencias-de-aplicacion.api';
import { vistaDeInsumo, type EntornoDeInsumos } from './vista-de-insumo';

const existencia: ExistenciaParaAplicar = {
  bodegaId: 'b',
  articuloId: 'a1',
  articuloCodigo: 'A1',
  articuloNombre: 'Fungicida',
  loteId: null,
  loteCodigo: null,
  cantidad: '10',
  unidadBaseNombre: 'litro',
};
const ficha = (cambios: Partial<DatosDeInsumoRegistrados>): DatosDeInsumoRegistrados => ({
  articuloId: 'a1',
  articuloNombre: 'Fungicida',
  ingredienteActivo: null,
  registro: null,
  diasDeCarencia: 14,
  diasDeReingreso: null,
  categoriaToxicologica: null,
  dosisPorHectarea: '1',
  ...cambios,
});
const entorno = (cambios: Partial<EntornoDeInsumos> = {}): EntornoDeInsumos => ({
  existencias: [existencia],
  fichas: new Map([['a1', ficha({})]]),
  areaM2: 6400,
  factores: { metrosPorVara: 0.8, varasCuadradasPorManzana: 10_000, varasCuadradasPorCaballeria: 640_000 },
  ...cambios,
});

describe('vista de un insumo', () => {
  it('sin elegir nada no hay vista', () => {
    expect(vistaDeInsumo({ clave: 1, existencia: null, cantidad: '' }, entorno())).toBeNull();
  });

  it('calcula la dosis por manzana y la carencia de la ficha', () => {
    const vista = vistaDeInsumo({ clave: 1, existencia: 'a1|', cantidad: '0.5' }, entorno());
    expect(vista?.dosisPorManzana).toBeCloseTo(0.5);
    expect(vista?.recomendadaPorManzana).toBeCloseTo(0.64);
    expect(vista?.mayorQueLaRecomendada).toBe(false);
    expect(vista?.diasDeCarencia).toBe(14);
  });

  it('avisa si la dosis pasa de la recomendada y si pide más de lo que hay', () => {
    const vista = vistaDeInsumo({ clave: 1, existencia: 'a1|', cantidad: '12' }, entorno());
    expect(vista?.mayorQueLaRecomendada).toBe(true);
    expect(vista?.masDeLoQueHay).toBe(true);
  });

  it('sin área no hay dosis y sin ficha no hay carencia', () => {
    const vista = vistaDeInsumo(
      { clave: 1, existencia: 'a1|', cantidad: '1' },
      entorno({ areaM2: null, fichas: new Map() }),
    );
    expect(vista?.dosisPorManzana).toBeNull();
    expect(vista?.diasDeCarencia).toBeNull();
    expect(vista?.mayorQueLaRecomendada).toBe(false);
  });
});
