import { describe, expect, it } from 'vitest';
import type { ArticuloParaReceta, UnidadParaReceta } from '../../servicios/catalogos.api';
import { recetaNueva, type EdicionDeReceta } from './edicion-de-receta';
import { datosDeReceta } from './datos-de-receta';
import { faltaDelPaso, primerPasoIncompleto } from './falta-en-la-receta';
import { diezDesdeMerma, mermaDesdeDiez, mermaValida } from './merma';
import { avisosDeReceta, unidadesDe } from './opciones-de-receta';

const articulo = (id: string, tipoDeInventario: string): ArticuloParaReceta => ({
  ...{ id, codigo: id, nombre: id, tipoDeInventario, unidadBaseId: 'lb', activo: true },
});
const unidad = (id: string, magnitud: string, factor: string | null): UnidadParaReceta => ({
  ...{ id, nombre: id, magnitud, factorALaReferencia: factor, activo: true },
});

function completa(): EdicionDeReceta {
  const edicion = { ...recetaNueva(), articuloId: 'mermelada', rendimiento: '100', unidadId: 'u' };
  Object.assign(edicion.renglones[0]!.articulos[0]!, {
    ...{ articuloId: 'fresa', cantidad: '60', unidadId: 'lb', pierdeDeDiez: '2' },
  });
  return edicion;
}

describe('la merma se pregunta de cada 10', () => {
  it('2 de cada 10 es 20 %, y de vuelta', () => {
    expect(mermaDesdeDiez('2')).toBe('20');
    expect(mermaDesdeDiez('')).toBe('0');
    expect(diezDesdeMerma('12.50')).toBe('1.25');
    expect(diezDesdeMerma('0.00')).toBe('');
    expect(mermaValida('10')).toBe(false);
  });
});

describe('escribir una receta', () => {
  it('pide cada cosa en su paso', () => {
    expect(faltaDelPaso(recetaNueva(), 0)).toContain('producto');
    expect(primerPasoIncompleto({ ...completa(), rendimiento: '' })).toBe(2);
    expect(primerPasoIncompleto(completa())).toBeNull();
  });

  it('manda el primer artículo como principal y toma los nombres que se dejaron vacíos', () => {
    const datos = datosDeReceta(completa(), (id) => `Nombre de ${id}`);

    expect(datos.nombre).toBe('Nombre de mermelada');
    expect(datos.version.renglones[0]).toMatchObject({
      nombre: 'Nombre de fresa',
      articulos: [{ articuloId: 'fresa', principal: true, mermaPorcentaje: '20' }],
    });
  });

  it('en lo que se hace por lote no manda elegir ni quitar', () => {
    const edicion = completa();
    edicion.renglones[0]!.sePuedeQuitar = true;

    expect(datosDeReceta(edicion, String).version.renglones[0]!.sePuedeQuitar).toBe(false);
  });

  it('ofrece la unidad base, las de su magnitud y los empaques', () => {
    const unidades = [unidad('lb', 'masa', '453'), unidad('oz', 'masa', '28'), unidad('saco', 'empaque', null)];
    const todas = [...unidades, unidad('litro', 'volumen', '1000')];

    const ofrecidas = unidadesDe(articulo('fresa', 'materia_prima'), todas, [{ unidadId: 'saco' }]);

    expect(ofrecidas.map((o) => o.valor)).toEqual(['lb', 'oz', 'saco']);
  });

  it('avisa si el producto no es terminado ni en proceso, y si el gas va dos veces', () => {
    const edicion = { ...completa(), gastosIndirectos: '60' };
    const articulos = [articulo('mermelada', 'mercaderia'), articulo('fresa', 'suministros')];

    expect(avisosDeReceta(edicion, articulos)).toHaveLength(2);
    expect(avisosDeReceta(completa(), [articulo('mermelada', 'producto_terminado')])).toEqual([]);
  });
});
