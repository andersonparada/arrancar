import { describe, expect, it } from 'vitest';
import { admitirDocumento } from './admision-de-documentos.js';
import { alertaDeNotaConCarteraApagada, avisoDeLimite } from './avisos.js';
import { validarContrasena } from './contrasena-del-cliente.js';
import { exigirVencimientoValido, proponerVencimiento, sumarDias, sumarMeses } from './vencimiento.js';

describe('vencimiento', () => {
  it('suma días y meses sin pasarse del fin de mes', () => {
    expect(sumarDias('2026-02-20', 10)).toBe('2026-03-02');
    expect(sumarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(sumarMeses('2026-11-30', 3)).toBe('2027-02-28');
  });

  it('con días propios usa los días; sin ellos, los meses por omisión; con cero días, vence el mismo día', () => {
    const base = { fechaEmision: '2026-03-10', mesesPorOmision: 1 };
    expect(proponerVencimiento({ ...base, diasDeCredito: 45 })).toBe('2026-04-24');
    expect(proponerVencimiento({ ...base, diasDeCredito: null })).toBe('2026-04-10');
    expect(proponerVencimiento({ ...base, diasDeCredito: 0 })).toBe('2026-03-10');
  });

  it('no admite un vencimiento anterior a la emisión', () => {
    expect(() => exigirVencimientoValido('2026-03-10', '2026-03-09')).toThrow(/anterior/);
    expect(() => exigirVencimientoValido('2026-03-10', '2026-03-10')).not.toThrow();
  });
});

describe('admisión con la cartera apagada', () => {
  const base = { tipo: 'factura', clase: 'cargo' as const, facturaEnCartera: false };

  it('encendida admite todo', () => {
    expect(admitirDocumento({ ...base, carteraEncendida: true })).toBe('normal');
  });

  it('apagada solo admite una nota sobre una factura que ya estaba', () => {
    const apagada = { ...base, carteraEncendida: false };
    expect(() => admitirDocumento(apagada)).toThrow(/apagada/);
    expect(() => admitirDocumento({ ...apagada, tipo: 'nota_de_credito' })).toThrow(/apagada/);
    expect(admitirDocumento({ ...apagada, tipo: 'nota_de_credito', facturaEnCartera: true })).toBe('excepcion');
    expect(() => admitirDocumento({ ...apagada, tipo: 'factura', facturaEnCartera: true })).toThrow(/apagada/);
  });
});

describe('avisos', () => {
  it('avisa solo si el saldo pasa del límite', () => {
    expect(avisoDeLimite(10000, 10000)).toEqual([]);
    expect(avisoDeLimite(10001, null)).toEqual([]);
    expect(avisoDeLimite(15050, 10000)).toEqual(['El cliente debe Q150.50 y pasa su límite de crédito de Q100.00.']);
  });

  it('la alerta de la nota con la cartera apagada depende de su clase', () => {
    expect(alertaDeNotaConCarteraApagada('abono')).toContain('saldo a favor');
    expect(alertaDeNotaConCarteraApagada('cargo')).toContain('débito');
  });
});

describe('contraseña del cliente', () => {
  const documentos = [{ fechaEmision: '2026-03-10' }];
  const valida = { numero: ' 77 ', fecha: '2026-03-12', fechaProbableDePago: null };

  it('limpia el número', () => {
    expect(validarContrasena(valida, documentos).numero).toBe('77');
  });

  it('rechaza número vacío, fecha antes de la emisión y fecha probable antes de la contraseña', () => {
    expect(() => validarContrasena({ ...valida, numero: '  ' }, documentos)).toThrow(/número/);
    expect(() => validarContrasena({ ...valida, fecha: '2026-03-09' }, documentos)).toThrow(/emisión/);
    expect(() => validarContrasena({ ...valida, fechaProbableDePago: '2026-03-11' }, documentos)).toThrow(/probable/);
  });
});
