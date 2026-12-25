import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { planDeLaFinca } from '../finca/plan.js';
import { CIFRAS_DE_EJEMPLO_DE_LA_FINCA } from './cifras-de-ejemplo.soporte.js';
import { minutosDeLaFinca } from './finca-minutos.js';

const textoDe = (dia: string): string => {
  const plan = planDeLaFinca(calendarioDeLaDemo(dia, dia));
  return JSON.stringify(minutosDeLaFinca(CIFRAS_DE_EJEMPLO_DE_LA_FINCA, plan));
};

describe('los minutos de la finca', () => {
  it('dicen cuántas horas poner a la labor por hora antes de guardar', () => {
    expect(textoDe('2027-01-04')).toContain('ponga 8 horas a Riego');
    expect(textoDe('2026-12-24')).toContain('ponga 4 horas a Riego');
  });

  it('en medio día dicen qué motivo elegir, y en día completo no piden ninguno', () => {
    expect(textoDe('2026-12-24')).toContain('en «¿Por qué fue medio día?» elija «Se fue antes o así quedamos»');
    expect(textoDe('2027-01-04')).not.toContain('¿Por qué fue medio día?');
  });

  it('en un día completo dan T-1 antes y después de guardar, en la pestaña Costos', () => {
    const texto = textoDe('2027-01-04');
    expect(texto).toContain('la pestaña «Costos»');
    expect(texto).toContain('antes de guardarlo Q11,030.54; después Q12,795.42');
    expect(texto).not.toContain('AVISO');
  });

  it('enseñan T-1 antes de aprobar la planilla, que cambia sus cifras', () => {
    const texto = textoDe('2027-01-04');
    expect(texto.indexOf('Lo que lleva el tabaco')).toBeLessThan(texto.indexOf('El recibo y aprobar la planilla'));
  });

  it('en medio asueto dicen lo poco que sí sube', () => {
    const texto = textoDe('2026-12-24');
    expect(texto).toContain('suben Q110.30');
    expect(texto).toContain('antes de guardarlo Q11,030.54; después Q11,140.84');
  });

  it.each(['2026-12-25', '2026-12-27'])('el %s no prometen que T-1 suba', (dia) => {
    const texto = textoDe(dia);
    expect(texto).toContain('no suben');
    expect(texto).toContain('antes de guardarlo Q11,030.54; después Q11,030.54');
    expect(texto).toContain('AVISO: hoy no es día completo');
  });

  it('dicen en qué reporte se lee cada cifra del dinero', () => {
    const texto = textoDe('2027-01-04');
    expect(texto).toContain('tarjeta «Cobrado sin caja ni banco»');
    expect(texto).toContain('menú «Cuentas por pagar» › «Reportes» › «Saldos por proveedor»');
    expect(texto).toContain('«Saldo acreedor (se debe)» Q0.00');
  });

  it('dicen a quién venderle y qué motivo de control elegir', () => {
    expect(textoDe('2027-01-04')).toContain('elija Acopio Barranco (ejemplo)');
    expect(textoDe('2027-01-04')).toContain('elija «Pendiente de factura electrónica»');
  });
});
