import { describe, expect, it } from 'vitest';
import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { convertirLineasAQuetzales, convertirRepartiendo } from './conversion-de-moneda.js';

const tipo = (texto: string) => TipoDeCambio.crear(texto);
const suma = (valores: readonly number[]) => valores.reduce((a, b) => a + b, 0);

describe('convertirRepartiendo', () => {
  it('la suma de las partes es la conversión del total al centavo', () => {
    const montos = [3333, 3333, 3334];
    const partes = convertirRepartiendo(montos, tipo('7.64489'));
    expect(suma(partes)).toBe(tipo('7.64489').aQuetzales(10000));
  });

  it('da los centavos sobrantes a las partes de mayor fracción y, a igualdad, a la primera', () => {
    // 1.50 × 3 líneas de 0.01 → cada una vale 0.015: el total (0.045) redondea a 0.05 (5 centavos).
    const partes = convertirRepartiendo([1, 1, 1], tipo('1.5'));
    expect(partes).toEqual([2, 2, 1]);
  });

  it('con un tipo entero no hay residuo', () => {
    expect(convertirRepartiendo([100, 250], tipo('8'))).toEqual([800, 2000]);
  });

  it('una lista vacía da vacío', () => {
    expect(convertirRepartiendo([], tipo('7.7'))).toEqual([]);
  });

  it('se cumple para muchas combinaciones', () => {
    for (const texto of ['7.64489', '7.71234567', '8.4321', '0.05']) {
      for (const montos of [[1], [199, 1, 5], [12345, 67890, 11, 3], [1, 1, 1, 1, 1, 1, 1]]) {
        const convertido = tipo(texto).aQuetzales(suma(montos));
        expect(suma(convertirRepartiendo(montos, tipo(texto)))).toBe(convertido);
      }
    }
  });
});

describe('convertirLineasAQuetzales', () => {
  it('convierte total, exento, otros impuestos e IDP escrito de cada línea', () => {
    const lineas = convertirLineasAQuetzales(
      [
        { total: 10000, exento: 1000, otrosImpuestos: 500, idp: null },
        { total: 5000, exento: 0, idp: 300 },
      ],
      tipo('8'),
    );
    expect(lineas).toEqual([
      { total: 80000, exento: 8000, otrosImpuestos: 4000, idp: null },
      { total: 40000, exento: 0, otrosImpuestos: 0, idp: 2400 },
    ]);
  });

  it('la suma de los totales en quetzales es la conversión del total de la factura', () => {
    const entrada = [
      { total: 3333, exento: 0 },
      { total: 3333, exento: 0 },
      { total: 3334, exento: 0 },
    ];
    const convertidas = convertirLineasAQuetzales(entrada, tipo('7.65432'));
    expect(suma(convertidas.map((linea) => linea.total))).toBe(tipo('7.65432').aQuetzales(10000));
  });

  it('una línea exenta de un documento de varias líneas no pasa de su total convertido', () => {
    const convertidas = convertirLineasAQuetzales(
      [
        { total: 100, exento: 0 },
        { total: 100, exento: 100 },
      ],
      tipo('7.705'),
    );
    for (const linea of convertidas) {
      expect((linea.exento ?? 0) + (linea.otrosImpuestos ?? 0) + (linea.idp ?? 0)).toBeLessThanOrEqual(linea.total);
    }
    expect(convertidas[1]).toMatchObject({ total: 770, exento: 770 });
  });

  it('una línea exenta con otros impuestos (exento + otros = total) no pasa de su total', () => {
    const [linea] = convertirLineasAQuetzales([{ total: 3, exento: 1, otrosImpuestos: 2 }], tipo('0.5'));
    expect((linea?.exento ?? 0) + (linea?.otrosImpuestos ?? 0)).toBeLessThanOrEqual(linea?.total ?? 0);
  });
});
