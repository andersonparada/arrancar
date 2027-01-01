import { describe, expect, it } from 'vitest';
import { conRinde, productoDeRecetaNuevo, recetaNueva } from './edicion-de-receta';
import { datosDeReceta } from './datos-de-receta';
import { faltaDelPaso, primerPasoIncompleto } from './falta-en-la-receta';
import { preguntaDeLoNormal } from './pregunta-de-lo-normal';

const nombreDe = (id: string) => ({ canal: 'Canal de res', leche: 'Leche', queso: 'Queso', lomo: 'Lomo' })[id] ?? id;

function despiece() {
  const inicial = conRinde(recetaNueva(), 'varios');
  return {
    ...inicial,
    ...{ rendimiento: '480', unidadId: 'lb' },
    materia: { ...inicial.materia, articulos: [{ ...inicial.materia.articulos[0]!, articuloId: 'canal' }] },
    productos: [{ ...productoDeRecetaNuevo(), articuloId: 'lomo', unidadId: 'lb', precio: '45' }],
  };
}

describe('receta de varios productos', () => {
  it('al elegir «Varios» quita el ingrediente en blanco y es por lote', () => {
    const edicion = conRinde({ ...recetaNueva(), seHace: 'al_vender' }, 'varios');

    expect(edicion.renglones).toEqual([]);
    expect(edicion.seHace).toBe('por_lote');
  });

  it('manda la materia prima como la tanda misma, sin merma, y los productos', () => {
    const datos = datosDeReceta(despiece(), nombreDe, () => ({ magnitud: 'masa' }) as never);

    expect(datos).toMatchObject({ articuloId: null, rinde: 'varios', nombre: 'Despiece de Canal de res' });
    expect(datos.version.renglones).toMatchObject([
      { esBase: true, veces: 1, articulos: [{ cantidad: '480', unidadId: 'lb', mermaPorcentaje: '0' }] },
    ]);
    expect(datos.version.productos).toMatchObject([{ articuloId: 'lomo', precioDeReferencia: '45' }]);
  });

  it('sin precio (quien no ve costos) manda nulo y no se traba', () => {
    const edicion = despiece();
    edicion.productos = edicion.productos.map((p) => ({ ...p, precio: '' }));

    expect(primerPasoIncompleto(edicion)).toBeNull();
    expect(datosDeReceta(edicion, nombreDe).version.productos?.[0]?.precioDeReferencia).toBeNull();
  });

  it('pide de qué sale y al menos un producto principal', () => {
    expect(faltaDelPaso(conRinde(recetaNueva(), 'varios'), 0)).toBe('Elija de qué sale: la materia prima.');
    const sinPrincipal = { ...despiece(), productos: [productoDeRecetaNuevo('subproducto')] };
    expect(faltaDelPaso(sinPrincipal, 1)).toBe('Anote al menos un producto principal.');
    expect(faltaDelPaso(despiece(), 2)).toBeNull();
  });

  it('pregunta por porcentaje si todo se pesa y por cantidad de materia si no', () => {
    const unidades: Record<string, { nombre: string; magnitud: string }> = {
      canal: { nombre: 'Libra', magnitud: 'masa' },
      lomo: { nombre: 'Libra', magnitud: 'masa' },
      leche: { nombre: 'Litro', magnitud: 'volumen' },
      queso: { nombre: 'Libra', magnitud: 'masa' },
    };
    const catalogos = {
      ...{ nombreDe, unidadBaseDe: (id: string | null) => unidades[id ?? ''] as never },
      nombreDeUnidad: (id: string | null) => ({ lt: 'Litro', lb: 'Libra', gal: 'Galón', kg: 'Kilogramo' })[id!] ?? '',
    };

    expect(preguntaDeLoNormal(despiece(), catalogos).etiqueta).toBe('¿Cuánto aprovecha normalmente? (%)');
    const queso = despiece();
    queso.materia.articulos[0]!.articuloId = 'leche';
    queso.unidadId = 'lt';
    queso.productos = [{ ...queso.productos[0]!, articuloId: 'queso' }];
    expect(preguntaDeLoNormal(queso, catalogos).etiqueta).toBe('¿Cuántos litros de leche usa por cada libra de queso?');
    // La tanda en galones y el queso anotado en kilos: se pregunta en lo mismo que se compara.
    queso.unidadId = 'gal';
    queso.productos = [{ ...queso.productos[0]!, unidadId: 'kg' }];
    expect(preguntaDeLoNormal(queso, catalogos).etiqueta).toBe(
      '¿Cuántos galones de leche usa por cada kilogramo de queso?',
    );
  });
});
