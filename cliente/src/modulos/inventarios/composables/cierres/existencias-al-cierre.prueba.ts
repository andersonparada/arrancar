import { describe, expect, it } from 'vitest';
import type { ExistenciaAlCierre } from '../../servicios/cierres.api';
import { agruparPorTipo, bodegasDeLaFoto, filtrarExistencias, valorDeLosRenglones } from './existencias-al-cierre';

const renglon = (cambios: Partial<ExistenciaAlCierre> = {}): ExistenciaAlCierre => ({
  articuloId: 'a1',
  articuloCodigo: 'MAI-01',
  articuloNombre: 'Maíz',
  bodegaId: 'b1',
  bodegaNombre: 'Bodega central',
  tipoDeInventario: 'mercaderia',
  enTransitoInterno: false,
  cantidad: '10.0000',
  costoUnitario: '5.000000',
  valor: '50.00',
  ...cambios,
});

describe('filtrar las existencias del cierre', () => {
  const lista = [
    renglon(),
    renglon({ articuloId: 'a2', articuloCodigo: 'SAL-01', articuloNombre: 'Sal', bodegaId: 'b2' }),
  ];

  it('sin filtros devuelve todo', () => {
    expect(filtrarExistencias(lista, { bodegaId: null, texto: '' })).toHaveLength(2);
  });

  it('busca por código o nombre sin importar mayúsculas ni espacios de más', () => {
    expect(filtrarExistencias(lista, { bodegaId: null, texto: '  sal ' }).map((r) => r.articuloId)).toEqual(['a2']);
    expect(filtrarExistencias(lista, { bodegaId: null, texto: 'mai-01' }).map((r) => r.articuloId)).toEqual(['a1']);
  });

  it('filtra por bodega', () => {
    expect(filtrarExistencias(lista, { bodegaId: 'b2', texto: '' }).map((r) => r.articuloId)).toEqual(['a2']);
  });
});

describe('agrupar por tipo de inventario', () => {
  it('ordena los tipos por nombre y suma el valor de cada uno', () => {
    const grupos = agruparPorTipo([
      renglon({ tipoDeInventario: 'suministros', valor: '10.50' }),
      renglon({ articuloId: 'a2', valor: '20.00' }),
      renglon({ articuloId: 'a3', valor: '0.25' }),
    ]);
    expect(grupos.map((g) => g.etiqueta)).toEqual(['Mercadería', 'Suministros']);
    expect(grupos.map((g) => g.valor)).toEqual(['20.25', '10.50']);
  });

  it('pone lo que está en tránsito después de lo que está en la bodega del mismo artículo', () => {
    const [grupo] = agruparPorTipo([renglon({ enTransitoInterno: true }), renglon()]);
    expect(grupo?.renglones.map((r) => r.enTransitoInterno)).toEqual([false, true]);
  });

  it('sin permiso de costos el valor del grupo y el total quedan en null', () => {
    const sinCostos = [renglon({ valor: null, costoUnitario: null })];
    expect(agruparPorTipo(sinCostos)[0]?.valor).toBeNull();
    expect(valorDeLosRenglones(sinCostos)).toBeNull();
  });
});

describe('bodegas de la foto', () => {
  it('lista cada bodega una vez, ordenadas por nombre', () => {
    const bodegas = bodegasDeLaFoto([
      renglon({ bodegaId: 'b2', bodegaNombre: 'Patio' }),
      renglon(),
      renglon({ articuloId: 'a2' }),
    ]);
    expect(bodegas).toEqual([
      { id: 'b1', nombre: 'Bodega central' },
      { id: 'b2', nombre: 'Patio' },
    ]);
  });
});
