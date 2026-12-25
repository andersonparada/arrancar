import { describe, expect, it } from 'vitest';
import { YaContadoFueraDePlazo, YaContadoMayorQueElSaldo, YaContadoSinConfirmar } from './errores-de-ya-contado.js';
import {
  AVISO_PASA_DEL_SALDO,
  dentroDelPlazo,
  exigirDentroDelPlazo,
  ofertaDeYaContado,
  revisarContraElSaldo,
} from './reglas-de-ya-contado.js';

const plazo = { inicio: '2027-01-01', meses: 3 };

describe('plazo para decir que ya estaba contada', () => {
  it('vale para lo anterior al inicio y lo de los primeros meses', () => {
    expect(dentroDelPlazo('2026-06-01', plazo)).toBe(true);
    expect(dentroDelPlazo('2027-03-31', plazo)).toBe(true);
    expect(dentroDelPlazo('2027-04-01', plazo)).toBe(false);
  });

  it('con cero meses solo lo anterior, y un inicio a fin de mes no se desborda', () => {
    expect(dentroDelPlazo('2027-01-01', { ...plazo, meses: 0 })).toBe(false);
    expect(dentroDelPlazo('2027-02-27', { inicio: '2026-11-30', meses: 3 })).toBe(true);
    expect(dentroDelPlazo('2027-02-28', { inicio: '2026-11-30', meses: 3 })).toBe(false);
  });

  it('dice cuántos meses pasaron', () => {
    expect(() => exigirDentroDelPlazo('2027-05-01', plazo)).toThrow('Ya pasaron más de 3 meses desde el inicio');
    expect(() => exigirDentroDelPlazo('2027-05-01', { ...plazo, meses: 0 })).toThrow(YaContadoFueraDePlazo);
  });
});

describe('marcar más que lo ya gastado', () => {
  const marca = { saldoCentavos: 100_000, yaMarcadoCentavos: 60_000, montoCentavos: 40_000 };
  const revisar = (montoCentavos: number, modo: 'avisar' | 'bloquear' = 'avisar', confirmado = false) =>
    revisarContraElSaldo({ ...marca, montoCentavos }, { modo, confirmado });

  it('hasta el saldo no dice nada', () => {
    expect(revisar(40_000)).toBeNull();
  });

  it('al pasar avisa y pide confirmar, o no deja si la empresa lo bloquea', () => {
    expect(() => revisar(40_001)).toThrow(YaContadoSinConfirmar);
    expect(revisar(40_001, 'avisar', true)).toBe(AVISO_PASA_DEL_SALDO);
    expect(() => revisar(40_001, 'bloquear', true)).toThrow(YaContadoMayorQueElSaldo);
  });
});

describe('cómo se ofrece en la bandeja', () => {
  const empresa = { ...plazo, haySaldos: true };

  it('es la acción principal antes del inicio y un enlace en los primeros meses', () => {
    expect(ofertaDeYaContado('2026-12-20', empresa)).toBe('principal');
    expect(ofertaDeYaContado('2027-01-05', empresa)).toBe('enlace');
    expect(ofertaDeYaContado('2027-04-05', empresa)).toBeNull();
  });

  it('sin saldos no hay enlace, y sin fecha de inicio no se ofrece nada', () => {
    expect(ofertaDeYaContado('2027-01-05', { ...empresa, haySaldos: false })).toBeNull();
    expect(ofertaDeYaContado('2026-12-20', { ...empresa, haySaldos: false })).toBe('principal');
    expect(ofertaDeYaContado('2026-12-20', { ...empresa, inicio: null })).toBeNull();
  });
});
