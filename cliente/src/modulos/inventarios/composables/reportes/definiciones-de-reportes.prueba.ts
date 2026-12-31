import { describe, expect, it } from 'vitest';
import {
  DEFINICIONES_DE_REPORTES,
  consultaDe,
  definicionDeReporte,
  erroresDeFiltros,
  filtrosIniciales,
} from './definiciones-de-reportes';

const definicion = (ruta: string) => definicionDeReporte(ruta)!;
const iniciales = filtrosIniciales(new Date(2026, 10, 29));

describe('definiciones de reportes', () => {
  it('los de lo recibido sin factura solo existen con Libro de compras', () => {
    const conModulo = DEFINICIONES_DE_REPORTES.filter((d) => d.requiereModulo).map((d) => d.ruta);
    expect(conModulo).toEqual(['recibido-sin-factura', 'consumido-sin-factura']);
  });

  it('hay once reportes con direcciones distintas', () => {
    const rutas = DEFINICIONES_DE_REPORTES.map((d) => d.ruta);
    expect(rutas).toHaveLength(11);
    expect(new Set(rutas).size).toBe(11);
    expect(definicionDeReporte('no-existe')).toBeUndefined();
  });
});

describe('filtrosIniciales', () => {
  it('propone hoy, el mes en curso y el último semestre terminado', () => {
    expect(iniciales).toMatchObject({ corte: '2026-11-29', desde: '2026-11-01', hasta: '2026-11-29' });
    expect(iniciales).toMatchObject({ anio: '2026', semestre: '1' });
  });

  it('de enero a junio propone el segundo semestre del año anterior', () => {
    expect(filtrosIniciales(new Date(2026, 2, 5))).toMatchObject({ anio: '2025', semestre: '2' });
  });
});

describe('erroresDeFiltros', () => {
  it('los filtros iniciales sirven para todo menos el kardex, que pide artículo', () => {
    for (const d of DEFINICIONES_DE_REPORTES.filter((x) => x.clave !== 'kardex')) {
      expect(erroresDeFiltros(d, iniciales)).toEqual({});
    }
    expect(erroresDeFiltros(definicion('kardex'), iniciales)).toEqual({ articuloId: 'Elija un artículo.' });
  });

  it('el rango al revés dice cómo corregirlo, y el kardex deja las fechas vacías', () => {
    const alReves = { ...iniciales, desde: '2026-12-01', hasta: '2026-11-01' };
    expect(erroresDeFiltros(definicion('rotacion'), alReves).desde).toMatch(/no puede ser posterior/);
    const kardex = { ...iniciales, articuloId: 'a1', desde: '', hasta: '' };
    expect(erroresDeFiltros(definicion('kardex'), kardex)).toEqual({});
  });

  it('exige fechas en los reportes de período y corte en existencias', () => {
    const vacias = { ...iniciales, desde: '', hasta: '', corte: '' };
    expect(Object.keys(erroresDeFiltros(definicion('ajustes-y-faltantes'), vacias))).toEqual(['desde', 'hasta']);
    expect(erroresDeFiltros(definicion('existencias-valuadas'), vacias).corte).toBeDefined();
  });

  it('valida año, semestre, días y meses sin movimiento', () => {
    expect(erroresDeFiltros(definicion('semestral'), { ...iniciales, anio: '26', semestre: null })).toEqual({
      anio: 'Escriba un año de cuatro cifras.',
      semestre: 'Elija el semestre.',
    });
    expect(erroresDeFiltros(definicion('articulos-por-vencer'), { ...iniciales, dias: '-1' }).dias).toBeDefined();
    expect(erroresDeFiltros(definicion('articulos-por-vencer'), { ...iniciales, dias: '' })).toEqual({});
    expect(erroresDeFiltros(definicion('rotacion'), { ...iniciales, sinMovimientoMeses: '0' })).toHaveProperty(
      'sinMovimientoMeses',
    );
  });
});

describe('consultaDe', () => {
  it('manda solo los filtros del reporte, sin vacíos y con números como números', () => {
    const filtros = { ...iniciales, bodegaId: 'b1', categoriaId: 'c1', dias: '45' };
    expect(consultaDe(definicion('articulos-por-vencer'), filtros)).toEqual({ dias: 45, bodegaId: 'b1' });
    expect(consultaDe(definicion('semestral'), filtros)).toEqual({ anio: 2026, semestre: 1 });
    expect(consultaDe(definicion('cuadre-del-kardex'), filtros)).toEqual({});
  });

  it('el kardex sin fechas no las manda', () => {
    const filtros = { ...iniciales, articuloId: 'a1', desde: '', hasta: '' };
    expect(consultaDe(definicion('kardex'), filtros)).toEqual({ articuloId: 'a1' });
  });
});
