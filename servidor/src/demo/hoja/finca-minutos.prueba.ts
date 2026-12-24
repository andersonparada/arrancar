import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { planDeLaFinca } from '../finca/plan.js';
import { cortadores, type Propuesta } from './cuadrilla.js';
import { minutosDeLaFinca, type CifrasDeLaFinca } from './finca-minutos.js';

const propuesta: Propuesta = {
  personas: 12,
  tarjetas: [
    { labor: 'Capado', lote: 'T-1', porHora: false, personas: [...cortadores(), ...Array<string>(7).fill('Otro')] },
    { labor: 'Riego', lote: 'T-1', porHora: true, personas: ['Quien riega'] },
  ],
};

const cifras: CifrasDeLaFinca = {
  cuadrilla: propuesta,
  m1: { quintales: 440, costo: 100, venta: 200, ganancia: 100 },
  t1: { registrado: 3_781_810, estimado: 12_442_446, total: 16_224_256 },
  nomina: { jornaleros: 12, jornal: 12_800, semana: null, semanaConAsueto: null },
  dinero: { porCobrar: 0, guardado: 0, banco: 0, porPagar: 0, ventaEnVivo: { cajas: 90, monto: 495_000 } },
};

const textoDe = (dia: string): string => {
  const plan = planDeLaFinca(calendarioDeLaDemo(dia, dia));
  return JSON.stringify(minutosDeLaFinca(cifras, plan));
};

describe('los minutos de la finca', () => {
  it('dicen cuántas horas poner a la labor por hora antes de guardar', () => {
    expect(textoDe('2027-01-04')).toContain('3) Poner 8 horas a Riego y «Guardar»');
    expect(textoDe('2026-12-24')).toContain('3) Poner 4 horas a Riego y «Guardar»');
  });

  it('en un día completo dan T-1 antes y después de guardar', () => {
    const texto = textoDe('2027-01-04');
    expect(texto).toContain('antes de guardarlo Q124,424.46; después Q126,189.35');
    expect(texto).not.toContain('AVISO');
  });

  it.each(['2026-12-24', '2026-12-25', '2026-12-27'])('el %s no prometen que T-1 suba', (dia) => {
    const texto = textoDe(dia);
    expect(texto).not.toContain('suben');
    expect(texto).not.toContain('después Q');
    expect(texto).toContain('no diga que el estimado sube');
    expect(texto).toContain('Estimado de la cuadrilla Q124,424.46');
    expect(texto).toContain('AVISO: hoy no es día completo');
  });

  it('dicen en qué reporte se lee lo que se debe', () => {
    const texto = textoDe('2027-01-04');
    expect(texto).toContain('Cuentas por pagar, Reportes, «Saldos por proveedor»');
    expect(texto).toContain('Saldos por proveedor: Por pagar Q0.00');
  });

  it('dicen qué motivo de control elegir al vender', () => {
    expect(textoDe('2027-01-04')).toContain('elija «Pendiente de factura electrónica»');
  });
});
