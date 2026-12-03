import { describe, expect, it } from 'vitest';
import { FormatoDeChequeInvalido } from '../../dominio/errores-de-impresion.js';
import { huellaDelFormato } from '../../dominio/formatos-de-cheque/huella-del-formato.js';
import { plantillaDeFabrica } from '../../dominio/formatos-de-cheque/semilla-de-plantillas.js';
import { resolverEnCapas } from './resolucion-en-capas.js';

const suelto = plantillaDeFabrica('cheque_suelto').formato;
const casillas = plantillaDeFabrica('cheque_suelto_casillas').formato;
const resolver = (ajustesDeCuenta: unknown = {}, ajusteDeChequera: unknown = {}, base: unknown = suelto) =>
  resolverEnCapas({ base, ajustesDeCuenta, ajusteDeChequera });

describe('gana la capa más específica, hoja por hoja', () => {
  it('la chequera mueve una hoja y el resto sigue a la cuenta y a la base', () => {
    const { formato } = resolver({ beneficiario: { xMm: 30, anchoMm: 90 } }, { beneficiario: { xMm: 31.5 } });

    expect(formato.beneficiario).toMatchObject({ xMm: 31.5, anchoMm: 90, yMm: suelto.beneficiario.yMm });
  });

  it('sin ajustes es la base, y el formato de la cuenta no trae la chequera', () => {
    const { formato, formatoDeLaCuenta } = resolver({}, { desplazamiento: { xMm: 1 } });

    expect(formatoDeLaCuenta).toEqual(suelto);
    expect(formato.desplazamiento.xMm).toBe(1);
  });
});

describe('lo que la chequera no puede tocar', () => {
  it.each([
    ['el papel', { papel: { anchoMm: 100 } }],
    ['visible', { beneficiario: { visible: false } }],
    ['preimpreso', { noNegociable: { preimpreso: true } }],
    ['la alineación', { talonFecha: { alineacion: 'centro' } }],
    ['el modo de la fecha', { fecha: { modo: 'casillas' } }],
    ['un null para apagar un campo', { talonConcepto: null }],
    ['el comprobante', { comprobante: { yMm: 5 } }],
  ])('rechaza cambiar %s', (_nombre, ajuste) => {
    expect(() => resolver({}, ajuste)).toThrow(FormatoDeChequeInvalido);
  });
});

describe('ajustes huérfanos', () => {
  it('la cuenta apaga un campo que la chequera ajustó: no reaparece y se informa', () => {
    const base = { ...suelto, talonConcepto: { xMm: 10, yMm: 60, anchoMm: 50, visible: true } };
    const { formato, huerfanos } = resolver({ talonConcepto: null }, { talonConcepto: { xMm: 12 } }, base);

    expect(formato.talonConcepto).toBeNull();
    expect(huerfanos).toEqual(['talonConcepto.xMm']);
  });

  it('la cuenta cambia el modo de la fecha y la chequera tenía fecha.dia: huérfano, no dañado', () => {
    const lugarYFecha = suelto.fecha.modo === 'texto' ? suelto.fecha.lugarYFecha : undefined;
    const cuenta = { fecha: { modo: 'texto', lugarYFecha } };
    const { formato, huerfanos } = resolver(cuenta, { fecha: { dia: { xMm: 106 } } }, casillas);

    expect(formato.fecha.modo).toBe('texto');
    expect(huerfanos).toEqual(['fecha.dia.xMm']);
  });
});

describe('cada capa se valida antes de mezclar', () => {
  it('rechaza una llave desconocida en la cuenta y en la chequera', () => {
    expect(() => resolver({ anotacion: {} })).toThrow(FormatoDeChequeInvalido);
    expect(() => resolver({}, { anotacion: {} })).toThrow(FormatoDeChequeInvalido);
  });

  it('rechaza una base inválida y capas que no son objeto', () => {
    expect(() => resolver({}, {}, { papel: {} })).toThrow(FormatoDeChequeInvalido);
    expect(() => resolver([], {})).toThrow(FormatoDeChequeInvalido);
    expect(() => resolver({}, null)).toThrow(FormatoDeChequeInvalido);
  });

  it('las medidas se escriben con un decimal', () => {
    expect(() => resolver({ beneficiario: { xMm: 30.25 } })).toThrow(FormatoDeChequeInvalido);
    expect(resolver({ beneficiario: { xMm: 30.3 } }).formato.beneficiario.xMm).toBe(30.3);
  });
});

describe('mezcla sin prototipos', () => {
  it('un __proto__ que viene de jsonb no cambia el prototipo ni pasa la validación', () => {
    const envenenado = JSON.parse('{"__proto__":{"polluted":true},"beneficiario":{"xMm":30}}') as unknown;

    expect(() => resolver(envenenado)).toThrow(FormatoDeChequeInvalido);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('huella del resultado', () => {
  it('cambia con la chequera y vuelve igual si el ajuste se deshace', () => {
    const sola = huellaDelFormato(resolver().formato);

    expect(huellaDelFormato(resolver({}, { desplazamiento: { xMm: 1 } }).formato)).not.toBe(sola);
    expect(huellaDelFormato(resolver({}, { desplazamiento: { xMm: 0 } }).formato)).toBe(sola);
  });
});
