import { describe, expect, it } from 'vitest';
import type { VistaDeReporte } from '../dto/reporte.dto.js';
import { columnasSegunVentas, ventasDelReporte } from './ventas-de-la-rentabilidad.js';

const vista = (ventas: VistaDeReporte['ventas']) => ({ ventas }) as VistaDeReporte;
const columnas = ['ciclo', 'ingresos', 'costoVendido', 'ajusteVendido', 'margen', 'deterioro'].map((clave) => ({
  clave,
}));
const SIN_VENDER = [{ ingresos: '0.00', costoVendido: '0.00', ajusteVendido: null }];

const claves = (ventas: VistaDeReporte['ventas'], filas: Record<string, string | null>[]) =>
  columnasSegunVentas(columnas, ventasDelReporte(vista(ventas), filas)).map((c) => c.clave);

describe('las ventas en la rentabilidad', () => {
  it('sin Ventas y cobros y sin ventas registradas no salen ingresos ni margen, y lo dice', () => {
    expect(claves('modulo_apagado', SIN_VENDER)).toEqual(['ciclo', 'deterioro']);
    expect(ventasDelReporte(vista('modulo_apagado'), SIN_VENDER).notas).toEqual([
      expect.stringContaining('la empresa no lleva sus ventas en Arrancar'),
    ]);
  });

  it('lo vendido cuando el módulo estaba activo se sigue viendo, con su nota', () => {
    const filas = [{ ingresos: '10.00', costoVendido: '4.00', ajusteVendido: '0.00' }];

    expect(claves('modulo_apagado', filas)).toHaveLength(columnas.length);
    expect(ventasDelReporte(vista('modulo_apagado'), filas).notas[0]).toContain('mientras Ventas y cobros estuvo');
  });

  it('con el módulo activo salen todas, aunque no se haya vendido; las notas ya no dicen «VCJ-14»', () => {
    for (const acceso of ['permitido', 'sin_permiso'] as const) {
      expect(claves(acceso, SIN_VENDER)).toHaveLength(columnas.length);
    }
    expect(ventasDelReporte(vista('permitido'), []).notas.join(' ')).not.toContain('VCJ');
  });
});
