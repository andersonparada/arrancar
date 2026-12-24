import { describe, expect, it } from 'vitest';
import {
  aplicacionNueva,
  claveDeExistencia,
  datosDeAplicacion,
  faltaParaGuardar,
  otraIgual,
  partirClave,
  type ContextoDeAplicacion,
  type EdicionDeAplicacion,
} from './edicion-de-aplicacion';

const contexto: ContextoDeAplicacion = {
  rubroDelTipo: 'rubro-1',
  factores: { metrosPorVara: 0.8, varasCuadradasPorManzana: 10_000, varasCuadradasPorCaballeria: 640_000 },
  varasPorLadoDeCuerda: 25,
};

function completa(cambios: Partial<EdicionDeAplicacion> = {}): EdicionDeAplicacion {
  return {
    ...aplicacionNueva('2026-12-10', { cicloId: 'ciclo-1', bodegaId: 'bodega-1' }),
    renglones: [{ clave: 1, existencia: claveDeExistencia({ articuloId: 'a1', loteId: null }), cantidad: '2.5' }],
    ...cambios,
  };
}

describe('claves de existencia', () => {
  it('guardan artículo y lote y los devuelven', () => {
    expect(partirClave(claveDeExistencia({ articuloId: 'a1', loteId: 'l1' }))).toEqual({
      articuloId: 'a1',
      loteId: 'l1',
    });
    expect(partirClave(claveDeExistencia({ articuloId: 'a1', loteId: null }))).toEqual({
      articuloId: 'a1',
      loteId: null,
    });
  });
});

describe('lo que se manda', () => {
  it('sin labor lleva el rubro del tipo elegido y la cantidad con cuatro decimales', () => {
    const datos = datosDeAplicacion(completa({ aplicador: ' Juan ' }), contexto);
    expect(datos.rubroId).toBe('rubro-1');
    expect(datos.aplicador).toBe('Juan');
    expect(datos.renglones).toEqual([{ articuloId: 'a1', loteId: null, cantidad: '2.5000', unidadId: null }]);
  });

  it('con labor no manda rubro: lo toma el servidor de la labor', () => {
    expect(datosDeAplicacion(completa({ laborId: 'labor-1' }), contexto).rubroId).toBeNull();
  });

  it('convierte el área a metros cuadrados', () => {
    const datos = datosDeAplicacion(completa({ areaCifra: '2', areaUnidad: 'manzana' }), contexto);
    expect(datos.areaTratadaM2).toBe('12800.00');
    expect(datosDeAplicacion(completa(), contexto).areaTratadaM2).toBeNull();
  });
});

describe('lo que falta para guardar', () => {
  it('con todo completo ya se puede', () => {
    expect(faltaParaGuardar(completa(), contexto)).toBeNull();
  });

  it('dice qué falta en el orden en que se llena', () => {
    expect(faltaParaGuardar(completa({ cicloId: null }), contexto)).toBe('Elija el ciclo.');
    expect(faltaParaGuardar(completa({ bodegaId: null }), contexto)).toContain('bodega');
    expect(faltaParaGuardar(completa(), { ...contexto, rubroDelTipo: null })).toContain('Elija qué se aplica');
  });

  it('con labor no pide el tipo', () => {
    expect(faltaParaGuardar(completa({ laborId: 'l' }), { ...contexto, rubroDelTipo: null })).toBeNull();
  });

  it('pide al menos un insumo con su cantidad y no admite repetidos', () => {
    const vacio = completa({ renglones: [{ clave: 1, existencia: null, cantidad: '' }] });
    expect(faltaParaGuardar(vacio, contexto)).toContain('al menos un insumo');
    const sinCantidad = completa({ renglones: [{ clave: 1, existencia: 'a1|', cantidad: '0' }] });
    expect(faltaParaGuardar(sinCantidad, contexto)).toContain('cantidad');
    const repetido = completa({
      renglones: [
        { clave: 1, existencia: 'a1|', cantidad: '1' },
        { clave: 2, existencia: 'a1|', cantidad: '2' },
      ],
    });
    expect(faltaParaGuardar(repetido, contexto)).toContain('repetido');
  });
});

describe('otra igual', () => {
  it('conserva el ciclo, la bodega, el tipo y el área, y vacía los insumos', () => {
    const anterior = completa({ tipoDeLaborId: 't1', areaCifra: '3', aplicador: 'Pedro' });
    const siguiente = otraIgual(anterior);
    expect(siguiente).toMatchObject({ cicloId: 'ciclo-1', bodegaId: 'bodega-1', tipoDeLaborId: 't1', areaCifra: '3' });
    expect(siguiente.aplicador).toBe('Pedro');
    expect(siguiente.renglones).toEqual([{ clave: 1, existencia: null, cantidad: '' }]);
  });
});

describe('una cantidad de insumo con decimales de más (NUM-2)', () => {
  it('no se redondea: pide corregirla', () => {
    const renglones = [{ clave: 1, existencia: 'a1|', cantidad: '1.00005' }];
    expect(faltaParaGuardar(completa({ renglones }), contexto)).toContain('4 decimales');
  });
});
