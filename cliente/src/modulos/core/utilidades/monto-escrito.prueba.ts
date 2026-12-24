import { describe, expect, it } from 'vitest';
import { COMA_MAL_PUESTA, errorDeNumeroEscrito, NO_ES_UN_NUMERO, numeroEscrito, sinMiles } from './numero-escrito';
import { aCentavos, tipoEscalado } from './conversion-de-montos';
import { centavosDe as enLiquidar } from '../../cuentas-por-liquidar/composables/dinero';
import { centavosDe as enPagar } from '../../cuentas-por-pagar/composables/dinero';
import { centavosDe as enCajaChica } from '../../caja-chica/composables/dinero';
import { aCentavos as enBancos } from '../../bancos/composables/comunes/centavos';
import { cantidadEnDiezmilesimas } from '../../cuentas-por-cobrar/composables/edicion-de-venta';
import { centavosDe as enLaPartida } from '../../contabilidad/composables/edicion-de-partida';
import { aCentavos as enElReparto } from '../../inventarios/composables/costos-adicionales/partes-a-mano';
import { esCantidadPositiva, esMontoValido } from '../../inventarios/composables/compartido/cantidades';

const BIEN: [string, string][] = [
  ['1,000.00', '1000.00'],
  ['1,000', '1000'],
  ['Q1,000.00', '1000.00'],
  ['  Q 1,000.00  ', '1000.00'],
  ['12,345,678.9', '12345678.9'],
  ['-1,000', '-1000'],
  ['Q-5', '-5'],
  ['1000', '1000'],
  ['.5', '.5'],
];
const MAL = ['1,5', '1,00', '10,00.5', '0,125', '1,0000', '1,000,00', ',5', '1000,000', '1.000,50'];

describe('lo escrito como monto (4C1)', () => {
  it.each(BIEN)('«%s» es «%s»', (escrito, limpio) => {
    expect(sinMiles(escrito)).toBe(limpio);
    expect(errorDeNumeroEscrito(escrito)).toBeNull();
  });

  it.each(MAL)('«%s» no se adivina: queda igual y se dice cómo escribirlo', (escrito) => {
    expect(sinMiles(escrito)).toBe(escrito);
    expect(errorDeNumeroEscrito(escrito)).toBe(COMA_MAL_PUESTA);
    expect(numeroEscrito(escrito)).toBe(escrito);
  });

  it('vacío no es un error, y las letras sí', () => {
    expect([errorDeNumeroEscrito(''), errorDeNumeroEscrito('  '), errorDeNumeroEscrito(null)]).toEqual([
      null,
      null,
      null,
    ]);
    expect(errorDeNumeroEscrito('abc')).toBe(NO_ES_UN_NUMERO);
    expect(errorDeNumeroEscrito('Q')).toBe(NO_ES_UN_NUMERO);
    expect(numeroEscrito('12abc')).toBe('12abc');
    expect(numeroEscrito('1,000.50')).toBe(1000.5);
  });

  it.each([
    ['el cobro y la venta', aCentavos],
    ['cuentas por liquidar', enLiquidar],
    ['cuentas por pagar', enPagar],
    ['caja chica', enCajaChica],
    ['bancos', enBancos],
  ])('%s: lee «Q1,000.00» en centavos', (_nombre, convertir) => {
    expect(convertir('Q1,000.00')).toBe(100000);
  });

  it('las demás lecturas entienden los miles y no leen una coma mal puesta', () => {
    expect([aCentavos('1,5'), enLiquidar('1,5'), enPagar('1,00'), enCajaChica('10,00.5')]).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(() => enBancos('1,5')).toThrow();
    expect([cantidadEnDiezmilesimas('1,000'), cantidadEnDiezmilesimas('1,5')]).toEqual([10_000_000, null]);
    expect([enLaPartida('1,000.50'), enElReparto('1,000.50')]).toEqual([100050, 100050]);
    expect([enLaPartida('1,5'), enElReparto('1,5')]).toEqual([0, 0]);
    expect([esCantidadPositiva('1,000'), esMontoValido('1,000.00'), esMontoValido('1,5')]).toEqual([true, true, false]);
    expect(tipoEscalado('7,5')).toBeNull();
  });
});
