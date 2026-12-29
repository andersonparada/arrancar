import { describe, expect, it } from 'vitest';
import { validarDocumentoDeInteres, documentoSugerido } from './documento-de-interes.js';
import { pactoQueRige, validarPacto, type Pacto, type PactoNuevo } from './pacto.js';
import { exigirTasaPermitida, ivaIncluido, nivelDeTasa, tasaMaxima, tasaPropuesta } from './tasa.js';

const referencia = { promedio: 13.05, fuente: 'Banco de Guatemala', fecha: '2026-11-30', factor: 2 };

describe('tope de la tasa', () => {
  it('propone el interés legal y bloquea arriba del doble del promedio', () => {
    expect([tasaPropuesta(referencia), tasaMaxima(referencia)]).toEqual([11.05, 26.1]);
    expect([13.05, 26.1, 26.11, 36].map((tasa) => nivelDeTasa(tasa, referencia))).toEqual([
      'permitida',
      'con_motivo',
      'bloqueada',
      'bloqueada',
    ]);
  });

  it('pide motivo sobre el promedio y no deja saltarse el tope con él', () => {
    expect(() => exigirTasaPermitida(18, referencia, null)).toThrow(/escriba el motivo/);
    expect(() => exigirTasaPermitida(18, referencia, 'Costo del dinero')).not.toThrow();
    expect(() => exigirTasaPermitida(36, referencia, 'Costumbre')).toThrow(/usura/);
  });

  it('saca el IVA incluido solo en el régimen que genera débito', () => {
    expect(ivaIncluido(14_795, true)).toBe(1_585);
    expect(ivaIncluido(14_795, false)).toBe(0);
  });
});

const pacto = (cambios: Partial<PactoNuevo> = {}): PactoNuevo => ({
  clienteId: 'c',
  tasaAnual: 18,
  desde: '2026-10-01',
  usoDelCliente: 'reventa',
  justificacionDelUso: 'Revende abarrotes',
  motivoDeLaTasa: 'Costo del dinero',
  archivoId: 'a',
  entregoCopia: true,
  ...cambios,
});
const cliente = { nombre: 'Distribuidora Quiroa', esTrabajador: false };
const contexto = { cliente, hoy: '2026-12-28', anterior: null };

describe('pacto de interés', () => {
  it('no admite trabajadores, consumidor final, fecha futura ni sin copia', () => {
    expect(() => validarPacto(pacto(), { ...contexto, cliente: { ...cliente, esTrabajador: true } })).toThrow(
      /trabajador/,
    );
    expect(() => validarPacto(pacto(), { ...contexto, cliente: { ...cliente, nombre: 'Consumidor Final' } })).toThrow(
      /identificado/,
    );
    expect(() => validarPacto(pacto({ desde: '2027-01-01' }), contexto)).toThrow(/futura/);
    expect(() => validarPacto(pacto({ entregoCopia: false }), contexto)).toThrow(/copia/);
    expect(() => validarPacto(pacto(), contexto)).not.toThrow();
  });

  it('subir la tasa no alcanza a las ventas anteriores (ejemplo 12)', () => {
    const base = { clienteId: 'c', diasDeGracia: 0 };
    const pactos: Pacto[] = [
      { ...base, id: '1', tasaAnual: 18, desde: '2026-10-01', hasta: '2026-12-01' },
      { ...base, id: '2', tasaAnual: 24, desde: '2026-12-01', hasta: null },
    ];
    expect(pactoQueRige(pactos, '2026-09-30')).toBeNull();
    expect(pactoQueRige(pactos, '2026-10-01')?.tasaAnual).toBe(18);
    expect(pactoQueRige(pactos, '2026-12-01')?.tasaAnual).toBe(24);
  });
});

const factura = { id: 'f', emision: '2026-10-01', deControl: false };

describe('documento del interés', () => {
  it('propone nota de débito dentro de dos meses y factura después o si cubre varias', () => {
    const general = (fecha: string) => ({ fecha, pequeno: false });
    expect(documentoSugerido([factura], general('2026-11-15'))).toBe('nota_de_debito');
    expect(documentoSugerido([factura], general('2026-12-15'))).toBe('factura');
    expect(documentoSugerido([factura, { ...factura, id: 'g' }], general('2026-11-15'))).toBe('factura');
    expect(documentoSugerido([factura], { fecha: '2026-11-15', pequeno: true })).toBe('factura_pequeno_contribuyente');
    expect(documentoSugerido([{ ...factura, deControl: true }], general('2026-11-15'))).toBe('comprobante');
  });

  it('exige el mismo total, que no sea anterior y la nota a tiempo sobre su factura', () => {
    const nota = { tipo: 'nota_de_debito', fechaEmision: '2026-11-15', totalCentavos: 8_285, documentoAfectadoId: 'f' };
    expect(() => validarDocumentoDeInteres(nota, [factura], [8_285])).not.toThrow();
    expect(() => validarDocumentoDeInteres(nota, [factura], [8_000])).toThrow(/igual/);
    expect(() => validarDocumentoDeInteres({ ...nota, fechaEmision: '2026-12-15' }, [factura], [8_285])).toThrow(
      /dos meses/,
    );
    expect(() => validarDocumentoDeInteres({ ...nota, documentoAfectadoId: 'x' }, [factura], [8_285])).toThrow(
      /corrige/,
    );
    expect(() =>
      validarDocumentoDeInteres({ ...nota, tipo: 'factura', fechaEmision: '2026-09-01' }, [factura], [8_285]),
    ).toThrow(/anterior/);
  });
});
