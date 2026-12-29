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

  it('lee el CSV de la estación total, separado por comas sin espacios, con y sin nombre', () => {
    const conNombre = entenderTabla('1,498567.47,1618268.72\nMojón 2,498600,1618268\n3,498600.5,1618300,');
    const sinNombre = entenderTabla('498567.47,1618268.72\n498600,1618268\n498600.5,1618300');

    expect(conNombre.problemas).toEqual([]);
    expect(conNombre.filas[0]).toEqual({ nombre: '1', x: 498567.47, y: 1618268.72 });
    expect(conNombre.filas[1]?.nombre).toBe('Mojón 2');
    expect(sinNombre.filas[0]).toEqual({ nombre: '1', x: 498567.47, y: 1618268.72 });
    expect(entenderTabla('1,100.5,200\n2,150,200\n3,150,260').filas[0]).toEqual({ nombre: '1', x: 100.5, y: 200 });
  });

  it('toma la X y la Y de un PNEZD, con o sin encabezado', () => {
    const filas = 'P1,1618268.72,498567.47,812.3,esquina del río\nP2,1618268,498600,812,cerco\nP3,1618300,498600,815,';

    for (const texto of [filas, `P,N,E,Z,D\n${filas}`]) {
      const tabla = entenderTabla(texto);
      expect(tabla.problemas).toEqual([]);
      expect(tabla.filas[0]).toEqual({ nombre: 'P1', x: 498567.47, y: 1618268.72 });
    }
  });

  it('toma la X y la Y del cuadro del plano pegado desde Excel', () => {
    const filas = [1, 2, 3].map((n) => `${n}\t${n + 1}\t45°10'\t35.20\t498,56${n}.0\t1,618,268.0`).join('\n');

    for (const texto of [filas, `Est.\tP.O.\tAzimut\tDistancia\tX\tY\n${filas}`]) {
      const tabla = entenderTabla(texto);
      expect(tabla.problemas).toEqual([]);
      expect(tabla.filas[0]).toMatchObject({ x: 498561, y: 1618268 });
    }
    expect(entenderTabla(`Est.\tP.O.\tAzimut\tDistancia\tX\tY\n${filas}`).filas[0]?.nombre).toBe('2');
  });

  it('con columnas de más que no se distinguen, pide solo tres', () => {
    for (const fila of ['1;2;100;200', '1\t498567\t498600\t812', '498567,4,1618268,7']) {
      expect(entenderTabla(fila).problemas[0]).toMatch(/Traiga solo tres columnas: nombre, X, Y/);
    }
  });

  it('con coma decimal de dos o tres cifras y coma con espacio, no pierde los decimales', () => {
    for (const [x, y] of [
      ['498560,47', '1618268,72'],
      ['498560,474', '1618268,725'],
      ['498560,474', '1618268'],
    ]) {
      const fila = `1, ${x}, ${y}`;
      const tabla = entenderTabla([fila, fila, `${fila},`].join('\n'));

      expect(tabla.problemas).toEqual([]);
      expect(tabla.filas[0]).toEqual({ nombre: '1', x: cifraEscrita(x!), y: cifraEscrita(y!) });
    }
    const pnez = 'P,N,E,Z\n' + 'P1, 1618268,72, 498560,47, 812,3\n'.repeat(3);
    expect(entenderTabla(pnez).filas[0]).toEqual({ nombre: 'P1', x: 498560.47, y: 1618268.72 });
  });

  it('con la coma decimal pegada a las columnas, pide solo tres en vez de truncar', () => {
    const filas = [
      '1,498560,47,1618268,72',
      '1,498560,474,1618268,725',
      '498560,474,1618268,725',
      '1,498560,474,1618268',
      '1,498560,1618268,725',
    ];

    for (const fila of filas)
      for (const texto of [fila, `P,X,Y\n${fila}`]) {
        const tabla = entenderTabla(texto);
        expect(tabla.filas).toEqual([]);
        expect(tabla.problemas[0]).toMatch(/Traiga solo tres columnas/);
      }
  });

  it('con enteros y altura, la lee si la coma lleva espacio o el encabezado titula la columna', () => {
    for (const texto of ['1, 498560, 1618268, 812\n'.repeat(3), 'P,X,Y,Z\n' + '1,498560,1618268,812\n'.repeat(3)]) {
      expect(entenderTabla(texto).filas[0]).toEqual({ nombre: '1', x: 498560, y: 1618268 });
    }
  });

  it('pegada de una hoja, respeta las celdas vacías al principio de la fila', () => {
    const esperada = { nombre: '1', x: 498560.4, y: 1618268.7 };
    const sinTitulo = '\tX\tY\n' + '1\t498560.4\t1618268.7\n'.repeat(3);
    const sinNombres = 'Punto\tX\tY\n' + '\t498560.4\t1618268.7\n'.repeat(3);
    const conMargen = '\t1\t498560.4\t1618268.7\n'.repeat(3);

    for (const texto of [sinTitulo, sinNombres, conMargen, `\n \n${sinTitulo}`]) {
      const tabla = entenderTabla(texto);
      expect(tabla.problemas).toEqual([]);
      expect(tabla.filas[0]).toEqual(esperada);
    }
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

describe('una fila sin Y (QA-21)', () => {
  it('dice que falta la Y y no toma el número del punto como X', () => {
    for (const fila of ['3\t500200', '3 500200']) {
      const { problemas } = entenderTabla(`1\t500000\t1618000\n2\t500100\t1618000\n${fila}`);
      expect(problemas).toEqual(['Fila 3: falta la Y.']);
    }
  });
});
