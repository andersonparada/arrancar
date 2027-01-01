import { describe, expect, it } from 'vitest';
import { reporteDe, reportesVisibles, type AccesoAReportes } from './catalogo-de-reportes';

const acceso = (modulos: string[], permisos = ['produccion.costos.ver']): AccesoAReportes => ({
  puede: (permiso) => permisos.includes(permiso),
  moduloActivo: (clave) => modulos.includes(clave),
});

const claves = (quien: AccesoAReportes) => reportesVisibles(quien).map((r) => r.clave);

describe('los reportes que se ofrecen', () => {
  it('el tope del mes solo existe con Contabilidad', () => {
    expect(claves(acceso(['produccion']))).not.toContain('tope-del-mes');
    expect(claves(acceso(['produccion', 'contabilidad']))).toContain('tope-del-mes');
    expect(reporteDe('tope-del-mes', acceso(['produccion']))).toBeNull();
  });

  it('sin permiso de costos solo queda lo de cantidades', () => {
    expect(claves(acceso(['produccion', 'contabilidad'], []))).toEqual(['esperado-contra-real', 'rendimiento']);
  });

  it('sin Ventas no se habla de vender', () => {
    const sinVentas = reportesVisibles(acceso(['produccion', 'contabilidad']));
    const conVentas = reporteDe('costo-y-margen', acceso(['produccion', 'cuentas-por-cobrar']));

    expect(JSON.stringify(sinVentas.map((r) => r.descripcion))).not.toMatch(/vend|gan[oó]/i);
    expect(conVentas?.descripcion).toContain('venderla');
  });
});
