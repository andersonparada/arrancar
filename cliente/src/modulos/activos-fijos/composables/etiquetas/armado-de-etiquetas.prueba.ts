import { describe, expect, it } from 'vitest';
import type { Activo } from '../../servicios/activos.api';
import {
  FORMATOS_DE_ETIQUETAS,
  altoDeImpresion,
  armarEtiquetas,
  idsDeLaDireccion,
  reglaDePagina,
  trazoDeQr,
  urlDeFicha,
} from './armado-de-etiquetas';

const activo = (id: string, codigo: string) =>
  ({ id, codigo, descripcion: `Bien ${codigo}`, localidadNombre: 'Bodega', costo: '1500.00' }) as Activo;

describe('etiquetas de activos', () => {
  it('el QR lleva solo el enlace a la ficha con el id', () => {
    expect(urlDeFicha('https://app.ejemplo.gt', 'abc')).toBe('https://app.ejemplo.gt/activos-fijos/activos/abc');
  });

  it('arma las etiquetas de los elegidos en el orden de la lista, sin datos sensibles', () => {
    const lista = [activo('1', 'AF-1'), activo('2', 'AF-2'), activo('3', 'AF-3')];
    const etiquetas = armarEtiquetas(lista, new Set(['3', '1']), 'https://x.gt');
    expect(etiquetas.map((e) => e.codigo)).toEqual(['AF-1', 'AF-3']);
    expect(Object.keys(etiquetas[0]!).sort()).toEqual(['codigo', 'descripcion', 'id', 'localidad', 'url']);
  });

  it('lee los ids de la dirección sin vacíos ni repetidos', () => {
    expect(idsDeLaDireccion('a, b,,a')).toEqual(['a', 'b']);
    expect(idsDeLaDireccion(['a', 'b,c'])).toEqual(['a', 'b', 'c']);
    expect(idsDeLaDireccion(undefined)).toEqual([]);
  });

  it('genera un trazo con módulos oscuros y un lado cuadrado', () => {
    const { trazo, lado } = trazoDeQr('https://x.gt/activos-fijos/activos/1');
    expect(lado).toBeGreaterThanOrEqual(21);
    expect(trazo.startsWith('M')).toBe(true);
    expect(trazoDeQr('https://x.gt/activos-fijos/activos/1').trazo).toBe(trazo);
  });

  it('ofrece hoja carta con 30 o con 10 y rollo, cada uno con su regla de página', () => {
    expect(FORMATOS_DE_ETIQUETAS.map((f) => f.clave)).toEqual(['carta-30', 'carta-10', 'rollo']);
    expect(reglaDePagina(FORMATOS_DE_ETIQUETAS[2]!)).toBe('@page { size: 50mm 30mm; margin: 0; }');
  });

  it('el rollo imprime con holgura en el alto para no sacar páginas en blanco; las hojas, con su alto', () => {
    expect(altoDeImpresion(FORMATOS_DE_ETIQUETAS[2]!)).toBe('29.8mm');
    expect(altoDeImpresion(FORMATOS_DE_ETIQUETAS[0]!)).toBe('1in');
  });
});
