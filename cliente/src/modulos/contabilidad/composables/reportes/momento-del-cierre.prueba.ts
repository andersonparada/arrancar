import { describe, expect, it } from 'vitest';
import { explicacionDelMomento, momentoDe } from './momento-del-cierre';

const reporte = (cambios = {}) => ({ hasta: '2026-12-31', ejercicioCerrado: true, antesDelCierre: false, ...cambios });

describe('el momento del cierre en el balance de comprobación', () => {
  it('no dice nada si el año no está cerrado o aún no hay reporte', () => {
    expect(momentoDe(null)).toBe('');
    expect(momentoDe(reporte({ ejercicioCerrado: false }))).toBe('');
  });

  it('dice de qué lado del cierre son las cifras', () => {
    expect(momentoDe(reporte())).toBe('Después del cierre');
    expect(momentoDe(reporte({ antesDelCierre: true }))).toBe('Antes del cierre');
  });

  it('explica cómo ver las ventas y gastos de un año cerrado', () => {
    expect(explicacionDelMomento(reporte())).toContain('elija «Antes del cierre»');
    expect(explicacionDelMomento(reporte({ antesDelCierre: true }))).toContain('El año 2026 está cerrado.');
  });
});
