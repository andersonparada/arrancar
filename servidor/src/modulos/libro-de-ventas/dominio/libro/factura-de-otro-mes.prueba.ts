import { describe, expect, it } from 'vitest';
import { notaDelCuadre, notaDelLibro, type FacturaDeOtroMes } from './factura-de-otro-mes.js';

const rechazada: FacturaDeOtroMes = {
  periodo: '2026-11-01',
  serie: 'A',
  numero: '10',
  fechaEmision: '2026-11-20',
  iva: 1200,
  sustituta: { serie: 'B', numero: '22', autorizacion: 'AUT-1', fecha: '2026-12-05', enLaSat: true },
};

describe('factura de otro mes', () => {
  it('en el mes del impuesto dice que el IVA se queda y que falta en la SAT', () => {
    expect(notaDelLibro(rechazada, '2026-11-01')).toContain('se queda en este mes');
    expect(notaDelCuadre(rechazada, '2026-11-01')).toContain('Falta IVA Q12.00');
  });

  it('en el mes de la sustituta no la suma y explica lo que sobra en la SAT', () => {
    expect(notaDelLibro(rechazada, '2026-12-01')).toContain('no se suma en este mes');
    expect(notaDelCuadre(rechazada, '2026-12-01')).toContain('Sobra IVA Q12.00');
  });

  it('no afirma que la sustituta esté en la SAT si no se ha visto', () => {
    const sinVer = { ...rechazada, sustituta: { ...rechazada.sustituta!, enLaSat: false } };

    for (const periodo of ['2026-11-01', '2026-12-01']) {
      expect(notaDelCuadre(sinVer, periodo)).toContain('no aparece vigente');
      expect(notaDelCuadre(sinVer, periodo)).not.toMatch(/Sobra|salió/);
    }
  });

  it('sin sustituta, la certificada tarde se explica sola', () => {
    const tarde = { ...rechazada, sustituta: null, fechaEmision: '2026-12-02' };

    expect(notaDelLibro(tarde, '2026-11-01')).toContain('cuenta en este mes');
    expect(notaDelLibro(tarde, '2026-12-01')).toContain('se declara allí');
    expect(notaDelCuadre(tarde, '2026-11-01')).toContain('salió en 12/2026');
  });
});
