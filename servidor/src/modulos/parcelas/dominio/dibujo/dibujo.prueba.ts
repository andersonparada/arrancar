import { describe, expect, it } from 'vitest';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import { avisosDelDibujo } from './avisos-de-dibujo.js';
import { Dibujo, type DatosDeDibujo } from './dibujo.js';
import { DibujoInvalido, DibujoYaAnulado } from './errores-de-dibujo.js';
import { cuadrado } from './figuras-de-prueba.soporte.js';
import type { Posicion } from './proyeccion.js';

const contexto = {
  empresaId: Identificador.nuevo<'Empresa'>(),
  parcelaId: 'p',
  localidadId: 'l',
  claveDeIdempotencia: 'c',
  hashDelContenido: 'h',
  enElPlano: true,
};

const esquina = (nombre: string, precisionM = 5) => ({ nombre, precisionM, lecturas: 20, corte: false });

const caminata = (cambios: Partial<DatosDeDibujo> = {}): DatosDeDibujo => ({
  metodo: 'esquinas',
  formatoDeArchivo: null,
  sistemaDeOrigen: 'wgs84',
  hechoEl: '2026-12-01',
  realizadoPor: null,
  geometria: [[cuadrado(100)]],
  esquinas: ['a', 'b', 'c', 'd'].map((n) => esquina(n)),
  precision: null,
  errorDeCierreM: 3,
  nombreDeArchivo: null,
  huellaDeArchivo: null,
  ...cambios,
});

describe('Dibujo', () => {
  it('calcula en el servidor área, perímetro, margen y precisiones', () => {
    const datos = Dibujo.registrar(contexto, caminata()).instantanea();
    expect(Number(datos.areaCalculadaM2)).toBeCloseTo(10_000, -1);
    expect(Number(datos.margenM2)).toBeGreaterThan(800);
    expect(datos).toMatchObject({ precisionTipicaM: '5.0', precisionPeorM: '5.0', vertices: 4, enElPlano: true });
  });

  it('si el contorno llega en sentido horario, las esquinas siguen a su vértice', () => {
    const [a, b, c, d] = cuadrado(100);
    const datos = Dibujo.registrar(contexto, caminata({ geometria: [[[a!, d!, c!, b!]]] })).instantanea();
    expect(datos.esquinas!.map(({ nombre }) => nombre)).toEqual(['a', 'd', 'c', 'b']);
  });

  it('rechaza una esquina con más de 30 m, esquinas que no cuadran y un archivo sin formato', () => {
    const mala = ['a', 'b', 'c', 'd'].map((n) => esquina(n, n === 'c' ? 45 : 5));
    expect(() => Dibujo.registrar(contexto, caminata({ esquinas: mala }))).toThrow(DibujoInvalido);
    expect(() => Dibujo.registrar(contexto, caminata({ esquinas: [esquina('a')] }))).toThrow(/corresponden/);
    expect(() => Dibujo.registrar(contexto, caminata({ metodo: 'archivo' }))).toThrow(/formato/);
  });

  it('rechaza enseguida un zigzag sin cruces que atraviesa el país', () => {
    const zigzag: Posicion[] = Array.from({ length: 1000 }, (_, i) => [i % 2 === 0 ? -92 : -89, 14 + i * 0.002]);
    const forma: Posicion[] = [...zigzag, [-93, 16.01], [-93, 13.9]];
    const datos = caminata({
      metodo: 'recorrido',
      geometria: [[forma]],
      esquinas: null,
      precision: { tipicaM: 5, peorM: 8 },
    });
    const inicio = Date.now();

    expect(() => Dibujo.registrar(contexto, datos)).toThrow(/más de 200 km/);
    expect(Date.now() - inicio).toBeLessThan(3_000);
  });

  it('un recorrido o mixto tampoco admite más de 30 m de precisión', () => {
    for (const metodo of ['recorrido', 'mixto'] as const) {
      const datos = caminata({ metodo, esquinas: null, precision: { tipicaM: 5, peorM: 99_999 } });
      expect(() => Dibujo.registrar(contexto, datos)).toThrow(/más de 30 m/);
    }
  });

  it('el archivo exige KML, nombre y huella; la tabla, un sistema plano; lo demás, ningún archivo', () => {
    const archivo = { metodo: 'archivo', formatoDeArchivo: 'kml', nombreDeArchivo: 'a.kml' } as const;
    const malos: Partial<DatosDeDibujo>[] = [
      { ...archivo, formatoDeArchivo: 'kmz', huellaDeArchivo: 'h' },
      { ...archivo, formatoDeArchivo: 'dxf', huellaDeArchivo: 'h' },
      { ...archivo, nombreDeArchivo: null, huellaDeArchivo: null },
      { ...archivo, huellaDeArchivo: 'h', sistemaDeOrigen: 'gtm' },
      { metodo: 'tabla', sistemaDeOrigen: 'wgs84' },
      { sistemaDeOrigen: 'utm15' },
      { nombreDeArchivo: 'caminata.kml', huellaDeArchivo: 'h' },
    ];
    for (const cambios of malos) {
      expect(() => Dibujo.registrar(contexto, caminata(cambios))).toThrow(DibujoInvalido);
    }
    const bueno = caminata({ ...archivo, huellaDeArchivo: 'h', esquinas: null, errorDeCierreM: null });
    expect(Dibujo.registrar(contexto, bueno).instantanea().nombreDeArchivo).toBe('a.kml');
  });

  it('un dibujo de tabla no lleva margen ni precisiones', () => {
    const datos = Dibujo.registrar(
      contexto,
      caminata({ metodo: 'tabla', sistemaDeOrigen: 'gtm', esquinas: null, errorDeCierreM: null }),
    ).instantanea();
    expect(datos).toMatchObject({ margenM2: null, precisionTipicaM: null, esquinas: null });
  });

  it('anulado deja el plano y no se anula dos veces', () => {
    const dibujo = Dibujo.registrar(contexto, caminata());
    const anulacion = { motivo: 'error', usuarioId: 'u', cuando: new Date() };
    dibujo.anular(anulacion);
    expect(dibujo.instantanea()).toMatchObject({ estado: 'anulado', enElPlano: false });
    expect(() => dibujo.anular(anulacion)).toThrow(DibujoYaAnulado);
    expect(() => dibujo.ponerEnElPlano()).toThrow(DibujoYaAnulado);
  });

  it('avisa sin bloquear: título, menos de media manzana, cierre y lejanía', () => {
    const datos = Dibujo.registrar(contexto, caminata({ errorDeCierreM: 12 })).instantanea();
    const avisos = avisosDelDibujo(datos, {
      latitud: '15.5',
      longitud: '-90.5',
      tituloM2: '20000.00',
      manzanaM2: 30_000,
    });
    expect(avisos).toHaveLength(4);
    expect(avisosDelDibujo(datos, { latitud: null, longitud: null, tituloM2: '10100', manzanaM2: 6987 })).toHaveLength(
      1,
    );
  });
});
