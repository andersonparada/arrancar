import { describe, expect, it } from 'vitest';
import { bloqueDelReporteSemestral, claseDeLaSatDe, SIN_CLASE_DE_LA_SAT } from './clase-sat.js';
import { TIPOS_DE_INVENTARIO } from './tipos-de-inventario.js';

describe('clase de la SAT por tipo de inventario', () => {
  it('pone cada tipo en su clase (V-4)', () => {
    expect(claseDeLaSatDe('mercaderia')).toBe('Bienes disponibles para la venta');
    expect(claseDeLaSatDe('materia_prima')).toBe('Materia prima');
    expect(claseDeLaSatDe('empaques')).toBe('Materia prima');
    expect(claseDeLaSatDe('producto_en_proceso')).toBe('Producto en proceso');
    expect(claseDeLaSatDe('producto_terminado')).toBe('Producto terminado');
  });

  it('deja suministros y repuestos sin clase mientras no se vea la plantilla (INV-P14 = c)', () => {
    expect(claseDeLaSatDe('suministros')).toBeNull();
    expect(claseDeLaSatDe('repuestos')).toBeNull();
    expect(bloqueDelReporteSemestral('suministros')).toBe(SIN_CLASE_DE_LA_SAT);
  });

  it('cubre los siete tipos: ninguno se pierde del reporte', () => {
    for (const tipo of TIPOS_DE_INVENTARIO) expect(bloqueDelReporteSemestral(tipo)).toBeTruthy();
  });
});
