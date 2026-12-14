import { describe, expect, it } from 'vitest';
import type { ExistenciaParaDescargar } from '../../servicios/referencias-de-inventario.api';
import {
  cantidadDeDescarga,
  cantidadTotalDeDescarga,
  descargaParaEnviar,
  descargaVacia,
  erroresDeDescarga,
  existenciaDelArticulo,
  hayDescarga,
  opcionesDeBodegasParaDescargar,
  textoDeDescuento,
} from './edicion-de-descarga';

const fila = (extra: Partial<ExistenciaParaDescargar>): ExistenciaParaDescargar => ({
  bodegaId: 'b1',
  articuloId: 'a1',
  articuloCodigo: 'IVE',
  articuloNombre: 'Ivermectina',
  loteId: null,
  loteCodigo: null,
  cantidad: '3.000',
  unidadBaseNombre: 'frasco',
  ...extra,
});

describe('descuento de Inventarios al aplicar', () => {
  it('sin nada escrito no hay descuento ni errores', () => {
    expect(hayDescarga(descargaVacia())).toBe(false);
    expect(erroresDeDescarga(descargaVacia())).toEqual({});
    expect(descargaParaEnviar(descargaVacia())).toBeNull();
  });

  it('la bodega y la cantidad van juntas', () => {
    expect(erroresDeDescarga({ bodegaId: 'b1', cantidad: '' })).toHaveProperty('cantidad');
    expect(erroresDeDescarga({ bodegaId: null, cantidad: '2' })).toHaveProperty('bodegaId');
    expect(erroresDeDescarga({ bodegaId: 'b1', cantidad: '2' })).toEqual({});
  });

  it('acepta coma, hasta tres decimales y exige mayor que cero', () => {
    expect(cantidadDeDescarga('0,25')).toBe(0.25);
    expect(cantidadDeDescarga('0.0001')).toBeNull();
    expect(cantidadDeDescarga('0')).toBeNull();
    expect(cantidadDeDescarga('-1')).toBeNull();
    expect(cantidadDeDescarga('abc')).toBeNull();
  });

  it('manda la cantidad con punto', () => {
    expect(descargaParaEnviar({ bodegaId: 'b1', cantidad: ' 0,5 ' })).toEqual({ bodegaId: 'b1', cantidad: '0.5' });
  });

  it('el total del lote se calcula sin errores de decimales', () => {
    expect(cantidadTotalDeDescarga('0.1', 3)).toBe(0.3);
    expect(cantidadTotalDeDescarga('0,125', 40)).toBe(5);
    expect(cantidadTotalDeDescarga('x', 40)).toBeNull();
  });

  it('las bodegas se ofrecen activas y por nombre, con la opción de no descontar', () => {
    const opciones = opcionesDeBodegasParaDescargar([
      { id: '2', codigo: 'B', nombre: 'Veterinaria', activo: true },
      { id: '3', codigo: 'C', nombre: 'Cerrada', activo: false },
      { id: '1', codigo: 'A', nombre: 'Bodega central', activo: true },
    ]);
    expect(opciones.map((o) => o.texto)).toEqual(['No descontar de Inventarios', 'Bodega central', 'Veterinaria']);
  });

  it('suma lo que hay del artículo en todos sus lotes de inventario', () => {
    const filas = [fila({}), fila({ loteId: 'l2', cantidad: '2.500' }), fila({ articuloId: 'otro' })];
    expect(existenciaDelArticulo(filas, 'a1')).toEqual({ cantidad: 5.5, unidad: 'frasco' });
    expect(existenciaDelArticulo(filas, 'nada')).toBeNull();
  });

  it('dice cuánto sale en total y de qué bodega, antes de aplicar', () => {
    const descarga = { bodegaId: 'b1', cantidad: '0,5' };
    const datos = { animales: 12, bodega: 'Central', unidad: 'frasco' };
    expect(textoDeDescuento(descarga, datos)).toBe('Se descontarán 6 frasco de la bodega «Central» de Inventarios.');
    expect(textoDeDescuento(descargaVacia(), datos)).toBe('');
  });
});
