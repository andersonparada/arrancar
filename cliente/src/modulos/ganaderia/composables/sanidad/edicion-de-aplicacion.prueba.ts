import { descargaVacia } from '../descarga/edicion-de-descarga';
import { describe, expect, it } from 'vitest';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import {
  aplicacionNueva,
  conProducto,
  datosDeAplicacion,
  erroresDeAplicacion,
  queFaltaParaAplicar,
  textoDeRetiroDeAplicacion,
} from './edicion-de-aplicacion';

const producto: ProductoParaAplicar = {
  id: 'p1',
  nombre: 'Ivermectina',
  diasDeRetiroDeLeche: 2,
  diasDeRetiroDeCarne: 28,
  dosisSugerida: '5.000',
  unidadDeDosis: 'ml',
  articuloId: null,
};
const lista = () => conProducto(aplicacionNueva('Juan', '2026-12-01'), producto);

describe('edición de la aplicación sanitaria', () => {
  it('un producto ligado a un artículo conserva la bodega y pide la cantidad; uno sin artículo la quita', () => {
    const ligado = { ...producto, articuloId: 'art-1' };
    const conBodega = { ...lista(), descarga: { ...descargaVacia(), bodegaId: 'b1', cantidad: '2' } };
    expect(conProducto(conBodega, ligado).descarga).toEqual({ ...descargaVacia(), bodegaId: 'b1' });
    expect(conProducto(conBodega, producto).descarga).toEqual(descargaVacia());
  });

  it('con bodega y cantidad manda la descarga; con la mitad, dice qué falta', () => {
    const lleno = { ...lista(), descarga: { ...descargaVacia(), bodegaId: 'b1', cantidad: '0.5' } };
    expect(datosDeAplicacion(lleno, 'a1', 'c')?.descarga).toEqual({ bodegaId: 'b1', cantidad: '0.5' });
    expect(datosDeAplicacion(lista(), 'a1', 'c')?.descarga).toBeNull();
    expect(erroresDeAplicacion({ ...lista(), descarga: { ...descargaVacia(), bodegaId: 'b1' } })).toHaveProperty(
      'cantidad',
    );
  });

  it('al elegir el producto propone su dosis y su unidad', () => {
    expect(lista()).toMatchObject({ productoId: 'p1', dosis: '5', unidadDeDosis: 'ml', aplicadoPor: 'Juan' });
  });

  it('sin producto dice qué hacer y no arma los datos', () => {
    const vacia = aplicacionNueva('Juan', '2026-12-01');
    expect(queFaltaParaAplicar(vacia)).toBe('Elija el producto que se aplica.');
    expect(datosDeAplicacion(vacia, 'a1', 'clave')).toBeNull();
  });

  it('la dosis y la unidad van juntas', () => {
    expect(erroresDeAplicacion({ ...lista(), unidadDeDosis: null })).toHaveProperty('unidadDeDosis');
    expect(erroresDeAplicacion({ ...lista(), unidadDeDosis: 'ml', dosis: '' })).toHaveProperty('dosis');
    expect(erroresDeAplicacion({ ...lista(), dosis: '0' })).toHaveProperty('dosis');
  });

  it('manda la dosis con punto y sin comas de miles', () => {
    expect(datosDeAplicacion({ ...lista(), dosis: '1,000' }, 'a1', 'c')).toMatchObject({ dosis: '1000' });
    const datos = datosDeAplicacion({ ...lista(), dosis: '2.5' }, 'a1', 'clave-1');
    expect(datos).toMatchObject({ animalId: 'a1', dosis: '2.5', unidadDeDosis: 'ml', claveDeCaptura: 'clave-1' });
  });

  it('sin dosis no manda unidad; los días vacíos van como null para usar los del producto', () => {
    const datos = datosDeAplicacion({ ...lista(), dosis: '', unidadDeDosis: null, motivo: '  ' }, 'a1', 'c');
    expect(datos).toMatchObject({
      dosis: null,
      unidadDeDosis: null,
      motivo: null,
      diasDeRetiroDeLeche: null,
      diasDeRetiroDeCarne: null,
    });
  });

  it('los días de la etiqueta mandan sobre los del producto y deben ser enteros de 0 a 365', () => {
    expect(datosDeAplicacion({ ...lista(), diasDeRetiroDeCarne: '0' }, 'a1', 'c')?.diasDeRetiroDeCarne).toBe(0);
    expect(erroresDeAplicacion({ ...lista(), diasDeRetiroDeCarne: '366' })).toHaveProperty('diasDeRetiroDeCarne');
    expect(erroresDeAplicacion({ ...lista(), diasDeRetiroDeLeche: '1.5' })).toHaveProperty('diasDeRetiroDeLeche');
  });

  it('dice los días de retiro con que se aplica', () => {
    expect(textoDeRetiroDeAplicacion(lista(), producto)).toBe('Retiro: leche 2 días, carne 28 días.');
    expect(textoDeRetiroDeAplicacion({ ...lista(), diasDeRetiroDeCarne: '1' }, producto)).toContain('carne 1 día.');
    expect(textoDeRetiroDeAplicacion(lista(), { ...producto, diasDeRetiroDeLeche: 0, diasDeRetiroDeCarne: 0 })).toBe(
      'Sin retiro de leche ni de carne.',
    );
  });

  it('el resumen suma los días de huevos y el número mal escrito no ofrece dejar vacío un dato obligatorio', () => {
    const edicion = { ...lista(), diasDeRetiroDeHuevos: '5' };
    expect(textoDeRetiroDeAplicacion(edicion, producto)).toBe(
      'Retiro: leche 2 días, carne 28 días. Retiro de huevos: 5 días.',
    );
    const mal = erroresDeAplicacion({ ...lista(), diasDeRetiroDeHuevos: 'x' });
    expect(mal.diasDeRetiroDeHuevos).toBe('Escriba días enteros de 0 a 365.');
  });
});
