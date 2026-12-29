import { describe, expect, it } from 'vitest';
import { exigirCausaDelCertificador, exigirPlazoDeAnulacion, type PlazoDeLaAnulacion } from './tramite-fel.js';

const plazo: PlazoDeLaAnulacion = {
  hoy: '2026-12-30',
  venceEl: '2027-01-29',
  fechaDeEmision: '2026-12-29',
  esConsumidorFinal: false,
  diasParaConsumidorFinal: 1,
};
const codigoDe = (cambios: Partial<PlazoDeLaAnulacion>) => () => exigirPlazoDeAnulacion({ ...plazo, ...cambios });

describe('la causa de anular una factura del certificador', () => {
  it('nunca es un error de captura, y la fecha no se escribe', () => {
    expect(() => exigirCausaDelCertificador({ causa: 'fel_anulada_en_la_sat' })).not.toThrow();
    expect(() => exigirCausaDelCertificador({})).not.toThrow();
    expect(() => exigirCausaDelCertificador({ causa: 'error_de_captura' })).toThrow(
      expect.objectContaining({ codigo: 'error_de_captura_con_certificador' }),
    );
    expect(() => exigirCausaDelCertificador({ fechaDeAnulacionSat: '2026-12-29' })).toThrow(
      expect.objectContaining({ codigo: 'fecha_de_anulacion_del_certificador' }),
    );
  });
});

describe('el plazo para anular', () => {
  it('llega hasta el vencimiento de la declaración del IVA del mes', () => {
    expect(codigoDe({ hoy: '2027-01-29' })).not.toThrow();
    expect(codigoDe({ hoy: '2027-01-30' })).toThrow('Ya venció');
  });

  it('a consumidor final, solo los días que diga la instalación', () => {
    const cf = { esConsumidorFinal: true };
    expect(codigoDe({ ...cf, hoy: '2026-12-30' })).not.toThrow();
    expect(codigoDe({ ...cf, hoy: '2026-12-31' })).toThrow('consumidor final');
    expect(codigoDe({ ...cf, hoy: '2026-12-31', diasParaConsumidorFinal: 2 })).not.toThrow();
  });
});
