import { describe, expect, it } from 'vitest';
import type { ProductoParaAplicar } from '../../servicios/catalogos.api';
import {
  datosDeLaSerie,
  pendientesDeSanidad,
  resumenParaAplicarALote,
  retiroMasLargo,
  textoParaTerminarSanidad,
  type AplicadaCapturada,
} from './aplicaciones-de-la-manga';
import { aplicacionNueva, conProducto } from './edicion-de-aplicacion';

const producto: ProductoParaAplicar = {
  id: 'p1',
  nombre: 'Ivermectina',
  diasDeRetiroDeLeche: 0,
  diasDeRetiroDeCarne: 28,
  dosisSugerida: '5',
  unidadDeDosis: 'ml',
};
const edicion = conProducto(aplicacionNueva('Juan', '2026-12-01'), producto);
const animales = [
  { id: 'a1', arete: '101', nombre: null },
  { id: 'a2', arete: '102', nombre: null },
  { id: 'a3', arete: '103', nombre: null },
];
const aplicada = (animalId: string, carne: string | null): AplicadaCapturada => ({
  aplicacionId: `ap-${animalId}`,
  animalId,
  rotulo: animalId,
  productoNombre: 'Ivermectina',
  retiroDeLecheHasta: null,
  retiroDeCarneHasta: carne,
  conDescarga: false,
});

describe('manga de sanidad', () => {
  it('los pendientes son los del lote que aún no recibieron el producto', () => {
    expect(pendientesDeSanidad(animales, [aplicada('a2', null)]).map((animal) => animal.id)).toEqual(['a1', 'a3']);
  });

  it('la serie trae una fila por animal, cada una con su clave', () => {
    let n = 0;
    const filas = datosDeLaSerie(edicion, animales, () => `clave-${++n}`);
    expect(filas?.map((fila) => fila.claveDeCaptura)).toEqual(['clave-1', 'clave-2', 'clave-3']);
    expect(filas?.[0]).toMatchObject({ animalId: 'a1', productoId: 'p1', dosis: '5', unidadDeDosis: 'ml' });
  });

  it('sin producto no hay serie', () => {
    expect(datosDeLaSerie(aplicacionNueva(), animales)).toBeNull();
  });

  it('la confirmación dice qué, a cuántos y el retiro', () => {
    const texto = resumenParaAplicarALote({ producto, edicion, nombreDelLote: 'Levante 1' }, 3);
    expect(texto).toContain('Ivermectina (5 ml por animal) a 3 animales del lote Levante 1');
    expect(texto).toContain('carne 28 días');
    expect(texto).toContain('todas o ninguna');
  });

  it('el texto de terminar dice cuántos faltan', () => {
    expect(textoParaTerminarSanidad(1, null)).toBe('Se aplicó a 1 animal.');
    expect(textoParaTerminarSanidad(5, 2)).toBe('Se aplicó a 5 animales y faltan 2 del lote.');
  });

  it('el retiro más largo es la fecha más lejana; sin retiro, null', () => {
    const lista = [aplicada('a1', '2026-12-20'), aplicada('a2', '2027-01-05'), aplicada('a3', null)];
    expect(retiroMasLargo(lista, 'carne')).toBe('2027-01-05');
    expect(retiroMasLargo(lista, 'leche')).toBeNull();
  });
});
