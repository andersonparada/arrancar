import { describe, expect, it } from 'vitest';
import type { VistaDeReporte } from '../dto/reporte.dto.js';
import { columnasSegunVentas, ventasDelReporte } from './ventas-de-la-rentabilidad.js';

type Cambios = Partial<Pick<VistaDeReporte, 'veTodasLasBodegas' | 'veTodasLasCajas'>>;

const vista = (ventas: VistaDeReporte['ventas'], cambios: Cambios = {}) =>
  ({ ventas, veTodasLasBodegas: true, veTodasLasCajas: true, ...cambios }) as VistaDeReporte;
const columnas = [
  'ciclo',
  'ingresos',
  'costoVendido',
  'ajusteVendido',
  'deterioroVendido',
  'margen',
  'deterioroOtros',
].map((clave) => ({
  clave,
}));

const claves = (ventas: VistaDeReporte['ventas'], hayVentas: boolean) =>
  columnasSegunVentas(columnas, ventasDelReporte(vista(ventas), hayVentas)).map((c) => c.clave);
const notas = (cambios: Cambios, hayVentas: boolean) =>
  ventasDelReporte(vista('modulo_apagado', cambios), hayVentas).notas;

describe('las ventas en la rentabilidad', () => {
  it('sin Ventas y cobros y sin ventas registradas no salen ingresos ni margen, y lo dice', () => {
    expect(claves('modulo_apagado', false)).toEqual(['ciclo', 'deterioroOtros']);
    expect(notas({}, false)).toEqual([expect.stringContaining('la empresa no lleva sus ventas en Arrancar')]);
  });

  it('sin ver todas las bodegas no afirma que la empresa no lleva sus ventas', () => {
    expect(notas({ veTodasLasBodegas: false }, false)).toEqual([
      expect.stringContaining('en las bodegas que usted ve'),
    ]);
  });

  it('lo vendido cuando el módulo estaba activo se sigue viendo, con su nota', () => {
    expect(claves('modulo_apagado', true)).toHaveLength(columnas.length);
    expect(notas({}, true)[0]).toContain('mientras Ventas y cobros estuvo');
    expect(notas({}, true).join(' ')).not.toContain('cajas que usted ve');
  });

  it('avisa que las cifras son solo de las cajas que ve', () => {
    expect(notas({ veTodasLasCajas: false }, true)[1]).toContain('Solo incluye las ventas de las cajas que usted ve.');
  });

  it('con el módulo activo salen todas, aunque no se haya vendido; las notas ya no dicen «VCJ-14»', () => {
    for (const acceso of ['permitido', 'sin_permiso'] as const) {
      expect(claves(acceso, false)).toHaveLength(columnas.length);
    }
    expect(ventasDelReporte(vista('permitido'), false).notas.join(' ')).not.toContain('VCJ');
  });
});
