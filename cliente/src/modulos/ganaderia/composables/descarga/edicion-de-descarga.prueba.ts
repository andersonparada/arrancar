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
  lotesDelArticulo,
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
    expect(erroresDeDescarga({ ...descargaVacia(), bodegaId: 'b1' })).toHaveProperty('cantidad');
    expect(erroresDeDescarga({ ...descargaVacia(), cantidad: '2' })).toHaveProperty('bodegaId');
    expect(erroresDeDescarga({ ...descargaVacia(), bodegaId: 'b1', cantidad: '2' })).toEqual({});
  });

  it('hasta tres decimales, mayor que cero; entiende la coma de miles y no adivina una coma mal puesta', () => {
    expect(cantidadDeDescarga('1,000')).toBe(1000);
    expect(cantidadDeDescarga('1,5')).toBeNull();
    expect(cantidadDeDescarga('0.25')).toBe(0.25);
    expect(cantidadDeDescarga('0.0001')).toBeNull();
    expect(cantidadDeDescarga('0')).toBeNull();
    expect(cantidadDeDescarga('-1')).toBeNull();
    expect(cantidadDeDescarga('abc')).toBeNull();
  });

  it('manda la cantidad con punto', () => {
    expect(descargaParaEnviar({ ...descargaVacia(), bodegaId: 'b1', cantidad: ' 0.5 ' })).toEqual({
      bodegaId: 'b1',
      cantidad: '0.5',
    });
  });

  it('el total del lote se calcula sin errores de decimales', () => {
    expect(cantidadTotalDeDescarga('0.1', 3)).toBe(0.3);
    expect(cantidadTotalDeDescarga('0.125', 40)).toBe(5);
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

  it('suma lo que hay del artículo sin lotes y no cuenta otros artículos', () => {
    const filas = [fila({}), fila({ cantidad: '2.500' }), fila({ articuloId: 'otro' })];
    expect(existenciaDelArticulo(filas, 'a1')).toEqual({ cantidad: 5.5, unidad: 'frasco' });
    expect(existenciaDelArticulo(filas, 'nada')).toBeNull();
  });

  it('dice cuánto sale en total y de qué bodega, antes de aplicar', () => {
    const descarga = { ...descargaVacia(), bodegaId: 'b1', cantidad: '0.5' };
    const datos = { animales: 12, bodega: 'Central', unidad: 'frasco' };
    expect(textoDeDescuento(descarga, datos)).toBe('Se descontarán 6 frasco de la bodega «Central» de Inventarios.');
    expect(textoDeDescuento(descargaVacia(), datos)).toBe('');
  });

  describe('artículo con lotes de inventario', () => {
    const lotes = [
      fila({ loteId: 'l2', loteCodigo: 'L-2', cantidad: '1.000' }),
      fila({ loteId: 'l1', loteCodigo: 'L-1', cantidad: '4.000' }),
    ];
    const conLote = { ...descargaVacia(), bodegaId: 'b1', cantidad: '1', exigeLote: true };

    it('ofrece los lotes por código con lo que hay en cada uno', () => {
      expect(lotesDelArticulo(lotes, 'a1').map((o) => o.valor)).toEqual(['l1', 'l2']);
      expect(lotesDelArticulo([fila({})], 'a1')).toEqual([]);
    });

    it('sin lote elegido no se puede enviar y dice cómo corregir', () => {
      expect(erroresDeDescarga(conLote)).toHaveProperty('loteId');
      expect(descargaParaEnviar(conLote)).toBeNull();
    });

    it('con lote elegido lo manda', () => {
      const elegido = { ...conLote, loteId: 'l1' };
      expect(erroresDeDescarga(elegido)).toEqual({});
      expect(descargaParaEnviar(elegido)).toEqual({ bodegaId: 'b1', cantidad: '1', loteId: 'l1' });
    });

    it('lo que hay es el del lote elegido, y nada mientras no se elige', () => {
      expect(existenciaDelArticulo(lotes, 'a1', 'l1')?.cantidad).toBe(4);
      expect(existenciaDelArticulo(lotes, 'a1')).toBeNull();
    });

    it('nombra el lote en el aviso de descuento', () => {
      const texto = textoDeDescuento(
        { ...conLote, loteId: 'l1' },
        { animales: 2, bodega: 'Central', unidad: 'frasco', lote: 'L-1' },
      );
      expect(texto).toBe('Se descontarán 2 frasco de la bodega «Central», lote L-1, de Inventarios.');
    });
  });
});
