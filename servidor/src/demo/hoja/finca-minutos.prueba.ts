import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { planDeLaFinca } from '../finca/plan.js';
import { CIFRAS_DE_EJEMPLO_DE_LA_FINCA } from './cifras-de-ejemplo.soporte.js';
import { minutosDeLaFinca } from './finca-minutos.js';

const textoDe = (dia: string, cifras = CIFRAS_DE_EJEMPLO_DE_LA_FINCA): string => {
  const plan = planDeLaFinca(calendarioDeLaDemo(dia, dia));
  return JSON.stringify(minutosDeLaFinca(cifras, plan));
};

const conSemana = (desde: string, hasta: string) => {
  const { nomina } = CIFRAS_DE_EJEMPLO_DE_LA_FINCA;
  return { ...CIFRAS_DE_EJEMPLO_DE_LA_FINCA, nomina: { ...nomina, semana: { ...nomina.semana!, desde, hasta } } };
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

  it('si la semana sin aprobar trae asueto, dicen que T-1 sube por el asueto y que el estimado no lo cuenta', () => {
    const texto = textoDe('2027-01-04', conSemana('2026-12-28', '2027-01-03'));
    expect(texto).toContain('las cifras del tabaco suben, sobre todo porque la planilla paga el asueto y su séptimo');
    expect(texto).toContain('El asueto de esa semana todavía no está');
  });

  it('sin asueto en esa semana, dicen que T-1 baja un poco por las prestaciones', () => {
    const texto = textoDe('2027-01-11', conSemana('2027-01-04', '2027-01-10'));
    expect(texto).toContain('las cifras del tabaco bajan un poco, porque la planilla provisiona menos prestaciones');
    expect(texto).not.toContain('El asueto de esa semana');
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
