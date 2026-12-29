import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { LecturaDeSistema, SistemaPlano } from '../../servicios/dibujos.api';
import { consejoDe, resumenDeLectura } from './sistemas';
import { cifraEscrita, entenderTabla } from './tabla-de-coordenadas';

const lectura = (sistema: SistemaPlano, distanciaM: number | null, cambios: Partial<LecturaDeSistema> = {}) =>
  ({
    sistema,
    fueraDelPais: false,
    parecenInvertidas: false,
    figura: { geometria: distanciaM === null ? null : [], distanciaM },
    ...cambios,
  }) as LecturaDeSistema;

describe('tabla de coordenadas escrita', () => {
  it('entiende el punto y la coma decimal y los miles', () => {
    expect(['498567.4', '498567,4', '1,618,268.7', '1.618.268,7', '-59969'].map(cifraEscrita)).toEqual([
      498567.4, 498567.4, 1618268.7, 1618268.7, -59969,
    ]);
    expect(['1e5', '0x10', '', '12a'].map(cifraEscrita)).toEqual([null, null, null, null]);
  });

  it('lee filas con nombre, pegadas de una hoja o escritas con comas, y salta el encabezado', () => {
    const { filas, problemas } = entenderTabla(
      'Punto\tX\tY\nMojón 1\t498567.4\t1618268.7\n2, 498600, 1618268.7\nesquina del río 498600 1618300\n',
    );

    expect(problemas).toEqual([]);
    expect(filas.map(({ nombre }) => nombre)).toEqual(['Mojón 1', '2', 'esquina del río']);
    expect(filas[1]).toMatchObject({ x: 498600, y: 1618268.7 });
  });

  it('sin nombre, numera; y voltea X e Y cuando se pide', () => {
    const texto = '498567;1618268\n498600;1618268\n498600;1618300';

    expect(entenderTabla(texto).filas[0]).toEqual({ nombre: '1', x: 498567, y: 1618268 });
    expect(entenderTabla(texto, true).filas[0]).toEqual({ nombre: '1', x: 1618268, y: 498567 });
  });

  it('dice qué fila está mal, o que faltan o sobran puntos', () => {
    expect(entenderTabla('1 498567 1618268\n2 abc 1618268\n3 1 2').problemas).toEqual([
      expect.stringMatching('Fila 2'),
    ]);
    expect(entenderTabla('1 498567 1618268').problemas[0]).toMatch(/al menos 3/);
    expect(entenderTabla('5000000 1\n'.repeat(3)).problemas[0]).toMatch(/no son coordenadas/);
    expect(entenderTabla('1 2\n'.repeat(501)).problemas[0]).toMatch(/hasta 500/);
    expect(entenderTabla('  ')).toEqual({ filas: [], problemas: [] });
  });
});

describe('consejo sobre el sistema', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('lejos en GTM y cerca en UTM 15: lo sugiere', () => {
    const lecturas = [lectura('gtm', 268_000), lectura('utm15', 120), lectura('utm16', 500_000)];

    expect(consejoDe(lecturas, 'gtm')).toMatchObject({
      texto: expect.stringMatching(/268 km.*Quizá es UTM zona 15, no GTM/),
      accion: { tipo: 'sistema', sistema: 'utm15' },
    });
    expect(consejoDe(lecturas, 'utm15')).toBeNull();
    expect(consejoDe(lecturas, 'no-se')).toBeNull();
  });

  it('de la que no cae en el país no habla de latitud ni longitud', () => {
    const fuera = lectura('utm16', null, { fueraDelPais: true });

    expect(resumenDeLectura(fuera)).toBe('Con UTM zona 16 no cae en Guatemala.');
  });

  it('ofrece voltear, y explica las coordenadas locales', () => {
    const invertida = { parecenInvertidas: true, fueraDelPais: true };
    const fuera = { fueraDelPais: true };

    expect(consejoDe([lectura('gtm', null, invertida)], 'gtm')?.accion).toEqual({ tipo: 'voltear' });
    expect(consejoDe([lectura('gtm', null, fuera), lectura('utm15', null, fuera)], 'gtm')?.texto).toMatch(/NAD27/);
  });
});
