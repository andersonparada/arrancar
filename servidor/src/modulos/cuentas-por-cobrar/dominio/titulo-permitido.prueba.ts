import { describe, expect, it } from 'vitest';
import {
  TituloNoPermitido,
  exigirNombreSinPalabrasProhibidas,
  exigirPrefijoSinPalabrasProhibidas,
  lecturasDe,
} from './titulo-permitido.js';

describe('prefijos prohibidos', () => {
  it.each([
    'FAC',
    'FACT',
    'FACE',
    'XFAC',
    'FEL',
    'DTE',
    'SAT',
    'SERIE',
    'UUID',
    'RES',
    'AUT',
    'NIT',
    'IVA',
    'NC',
    'ND',
  ])('rechaza %s', (prefijo) => {
    expect(() => exigirPrefijoSinPalabrasProhibidas(prefijo)).toThrow(TituloNoPermitido);
  });

  it.each(['FCAM', 'FPEQ', 'FCAP', 'FESP', 'FCCA', 'NABN', 'NCRE', 'NDEB', 'RDON', 'RECI', 'RECIBO'])(
    'rechaza el código de DTE %s y lo que empieza con él',
    (prefijo) => {
      expect(() => exigirPrefijoSinPalabrasProhibidas(prefijo)).toThrow(TituloNoPermitido);
    },
  );

  it.each(['F4C', 'F3L', 'D7E', '54T', 'N1T', 'IV4', 'S3R1E'])('rechaza la sustitución %s', (prefijo) => {
    expect(() => exigirPrefijoSinPalabrasProhibidas(prefijo)).toThrow(TituloNoPermitido);
  });

  it.each(['CV', 'RC', 'RP', 'PRESTA', 'PAUTA', 'DIVA', 'VIVA', 'MOS1', 'A1', 'TK'])('acepta %s', (prefijo) => {
    expect(() => exigirPrefijoSinPalabrasProhibidas(prefijo)).not.toThrow();
  });

  it('«empieza» no es «contiene»: un prefijo legítimo puede llevar IVA o RES adentro', () => {
    expect(() => exigirPrefijoSinPalabrasProhibidas('DIVA')).not.toThrow();
    expect(() => exigirPrefijoSinPalabrasProhibidas('PRES')).not.toThrow();
  });
});

describe('nombres prohibidos', () => {
  it.each([
    'Factura',
    'FACTURA rápida',
    'f4ctura de mostrador',
    'Nota de certificación',
    'Autorización',
    'Serie A',
    'DTE',
  ])('rechaza «%s»', (nombre) => {
    expect(() => exigirNombreSinPalabrasProhibidas(nombre)).toThrow(TituloNoPermitido);
  });

  it.each(['Mostrador', 'Comprobante de venta', 'Pedido', 'Fieles del barrio', 'Caja 24', 'Venta en línea'])(
    'acepta «%s»',
    (nombre) => {
      expect(() => exigirNombreSinPalabrasProhibidas(nombre)).not.toThrow();
    },
  );
});

describe('lecturas de un texto', () => {
  it('quita acentos, pasa a mayúsculas y cambia dígitos por letras, con las dos lecturas del 1', () => {
    expect(lecturasDe('Fácil1')).toEqual(['FACILI', 'FACILL']);
    expect(lecturasDe('ab')).toEqual(['AB']);
  });
});
