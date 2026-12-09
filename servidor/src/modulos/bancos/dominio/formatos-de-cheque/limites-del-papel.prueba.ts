import { describe, expect, it } from 'vitest';
import { CampoFueraDelPapel } from '../errores-de-formatos-de-cheque.js';
import { camposFueraDelPapel, exigirQueCabeEnElPapel } from './limites-del-papel.js';
import { CLAVES_DE_PLANTILLA, plantillaDeFabrica } from './semilla-de-plantillas.js';

describe('límites del papel', () => {
  it.each(CLAVES_DE_PLANTILLA)('la semilla «%s» cabe en el papel', (clave) => {
    expect(camposFueraDelPapel(plantillaDeFabrica(clave).formato)).toEqual([]);
  });

  it('nombra el campo que se sale, también por el desplazamiento', () => {
    const formato = plantillaDeFabrica('cheque_suelto').formato;
    const corrido = { ...formato, desplazamiento: { xMm: 20, yMm: 0 } };

    expect(camposFueraDelPapel(corrido)).toContain('fecha.lugarYFecha');
    expect(() => exigirQueCabeEnElPapel(corrido)).toThrow(CampoFueraDelPapel);
  });

  it('un campo oculto no cuenta', () => {
    const formato = plantillaDeFabrica('cheque_suelto').formato;
    const oculto = { ...formato, beneficiario: { ...formato.beneficiario, xMm: 400, visible: false } };

    expect(camposFueraDelPapel(oculto)).toEqual([]);
  });

  it('la segunda línea del monto en letras también debe caber', () => {
    const formato = plantillaDeFabrica('cheque_suelto').formato;
    const { montoEnLetras } = formato;
    const ancha = { ...montoEnLetras, segundaLinea: { xMm: 150, yMm: 40, anchoMm: 100 } };
    const baja = { ...montoEnLetras, segundaLinea: { xMm: 25, yMm: 390, anchoMm: 100 } };

    expect(camposFueraDelPapel({ ...formato, montoEnLetras: ancha })).toEqual(['montoEnLetras.segundaLinea']);
    expect(camposFueraDelPapel({ ...formato, montoEnLetras: baja })).toEqual(['montoEnLetras.segundaLinea']);
    expect(camposFueraDelPapel({ ...formato, montoEnLetras: { ...ancha, visible: false } })).toEqual([]);
  });
});
