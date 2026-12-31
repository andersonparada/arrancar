import { describe, expect, it } from 'vitest';
import type { ProductoDeVersion } from './productos.js';
import type { DatosDeVersion } from './receta.js';
import { revisarLoQueRinde, revisarPublicacionDeVarios } from './revision-de-varios.js';

const producto = (articuloId: string, cambios: Partial<ProductoDeVersion> = {}): ProductoDeVersion => ({
  ...{ articuloId, unidadId: 'lb', clase: 'principal', precioDeReferencia: '22', diasDeVida: null },
  ...{ sinIva: false, usarSiemprePrecio: false },
  ...cambios,
});

const leche = (cantidad = '100', mermaPorcentaje = '0') => ({
  ...{ nombre: 'Leche', veces: 1, seEligeAlVender: false, sePuedeQuitar: false, esBase: true },
  articulos: [{ articuloId: 'leche', cantidad, unidadId: 'l', mermaPorcentaje, principal: true }],
});

const version = (cambios: Partial<DatosDeVersion> = {}): DatosDeVersion => ({
  ...{ rendimiento: '100', unidadId: 'l', manoDeObra: '0', gastosIndirectos: '0', diasDeVida: null },
  ...{ preparacion: null, rendimientoNormal: '3.5', renglones: [leche()] },
  productos: [producto('queso'), producto('suero', { clase: 'subproducto' })],
  ...cambios,
});

const VARIOS = { rinde: 'varios' as const, seHace: 'por_lote' as const, articuloId: null };
const UNO = { rinde: 'un_producto' as const, seHace: 'por_lote' as const, articuloId: 'queso' };

describe('lo que rinde una receta', () => {
  it('varios: solo por lote, sin artículo propio, sin repetir y sin días de vida de la receta', () => {
    expect(() => revisarLoQueRinde(version(), VARIOS)).not.toThrow();
    expect(() => revisarLoQueRinde(version(), { ...VARIOS, seHace: 'al_vender' })).toThrow('por lote');
    expect(() => revisarLoQueRinde(version(), { ...VARIOS, articuloId: 'queso' })).toThrow('lista');
    const repetidos = version({ productos: [producto('queso'), producto('queso')] });
    expect(() => revisarLoQueRinde(repetidos, VARIOS)).toThrow('repetido');
    expect(() => revisarLoQueRinde(version({ diasDeVida: 3 }), VARIOS)).toThrow('cada producto');
  });

  it('un producto: lleva su artículo y nada de lo de varios', () => {
    const sencilla = version({ productos: [], rendimientoNormal: null, renglones: [{ ...leche(), esBase: false }] });
    expect(() => revisarLoQueRinde(sencilla, UNO)).not.toThrow();
    expect(() => revisarLoQueRinde(sencilla, { ...UNO, articuloId: null })).toThrow('qué produce');
    expect(() => revisarLoQueRinde(version(), UNO)).toThrow('lista de productos');
  });

  it('al publicar exige la materia prima igual a la tanda y un producto principal', () => {
    expect(() => revisarPublicacionDeVarios(version())).not.toThrow();
    expect(() => revisarPublicacionDeVarios(version({ renglones: [] }))).toThrow('materia prima');
    expect(() => revisarPublicacionDeVarios(version({ renglones: [leche('90')] }))).toThrow('tanda');
    expect(() => revisarPublicacionDeVarios(version({ renglones: [leche('100', '2')] }))).toThrow('tanda');
    const soloSobrantes = version({ productos: [producto('suero', { clase: 'subproducto' })] });
    expect(() => revisarPublicacionDeVarios(soloSobrantes)).toThrow('principal');
  });
});
