import { describe, expect, it } from 'vitest';
import { estadoDeLaPrueba, type DatosDeLaPrueba } from './prueba-del-formato.js';

const huella = (letra: string) => `v1:${letra.repeat(64)}`;

const datos = (cambios: Partial<DatosDeLaPrueba> = {}): DatosDeLaPrueba => ({
  huella: huella('a'),
  esFormatoDeLaCuenta: true,
  tieneAjusteFino: false,
  descripcionDeLaChequera: 'serie A',
  versionDeBase: 3,
  huellaProbadaDelFormato: null,
  huellaProbadaDeLaChequera: null,
  huellasDeOtrasVersiones: [],
  ...cambios,
});

describe('si el formato resuelto está probado y por qué no', () => {
  it('está probado si su huella es la del formato de la cuenta o la de la propia chequera', () => {
    expect(estadoDeLaPrueba(datos({ huellaProbadaDelFormato: huella('a') }))).toEqual({ probado: true, motivo: null });
    expect(estadoDeLaPrueba(datos({ huellaProbadaDeLaChequera: huella('a') }))).toEqual({
      probado: true,
      motivo: null,
    });
  });

  it('sin ninguna prueba dice que nunca se hizo', () => {
    expect(estadoDeLaPrueba(datos())).toEqual({
      probado: false,
      motivo: 'Nunca se hizo la prueba de alineación de este formato.',
    });
  });

  it('con ajuste fino solo cuenta la prueba de la chequera: la del formato no sirve', () => {
    const resultado = estadoDeLaPrueba(datos({ tieneAjusteFino: true, huellaProbadaDelFormato: huella('b') }));

    expect(resultado.motivo).toBe('Nunca se hizo la prueba de alineación de este formato.');
  });

  it('el primer motivo que aplique: versión adoptada, ajuste de la chequera o formato de la cuenta', () => {
    const adoptada = datos({ huellaProbadaDelFormato: huella('b'), huellasDeOtrasVersiones: [huella('b')] });
    const delAjuste = datos({ tieneAjusteFino: true, huellaProbadaDeLaChequera: huella('b') });
    const delFormato = datos({ huellaProbadaDelFormato: huella('b') });

    expect(estadoDeLaPrueba(adoptada).motivo).toBe('Adoptó la versión 3 de la base después de la prueba.');
    expect(estadoDeLaPrueba(delAjuste).motivo).toBe('El ajuste de la chequera serie A cambió después de su prueba.');
    expect(estadoDeLaPrueba(delFormato).motivo).toBe('El formato de la cuenta cambió después de su prueba.');
  });

  it('una chequera con base directa a la que se le quitó el ajuste dice que su ajuste cambió', () => {
    const resultado = estadoDeLaPrueba(datos({ esFormatoDeLaCuenta: false, huellaProbadaDeLaChequera: huella('b') }));

    expect(resultado.motivo).toBe('El ajuste de la chequera serie A cambió después de su prueba.');
  });
});
