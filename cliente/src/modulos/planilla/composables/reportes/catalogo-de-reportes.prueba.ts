import { describe, expect, it } from 'vitest';
import {
  CATALOGO_DE_REPORTES_DE_PLANILLA,
  puedeExportarElReporte,
  reporteDeLaClave,
  reportesVisibles,
} from './catalogo-de-reportes';

const conPermisos =
  (...permisos: string[]) =>
  (permiso: string): boolean =>
    permisos.includes(permiso);

describe('catálogo de reportes de planilla', () => {
  it('tiene los dieciocho reportes del servidor, sin claves repetidas', () => {
    const claves = CATALOGO_DE_REPORTES_DE_PLANILLA.map((r) => r.clave);
    expect(claves).toHaveLength(18);
    expect(new Set(claves).size).toBe(18);
  });

  it('una clave desconocida no existe', () => {
    expect(reporteDeLaClave('contingencia-laboral')?.titulo).toBe('Contingencia laboral');
    expect(reporteDeLaClave('no-existe')).toBeUndefined();
  });

  it('sin ver montos solo se ofrecen los cuatro que salen sin dinero', () => {
    const claves = reportesVisibles(conPermisos()).map((r) => r.clave);
    expect(claves).toEqual(['datos-incompletos', 'cuadrillas', 'trabajo-por-dia', 'contingencia-laboral']);
    expect(reportesVisibles(conPermisos('planilla.montos.ver'))).toHaveLength(18);
  });

  it('exportar pide su permiso y, en el libro y el IGSS, también ver trabajadores', () => {
    const libro = reporteDeLaClave('libro-de-salarios')!;
    const isr = reporteDeLaClave('isr-retenido-por-mes')!;
    expect(puedeExportarElReporte(isr, conPermisos())).toBe(false);
    expect(puedeExportarElReporte(isr, conPermisos('planilla.reportes.exportar'))).toBe(true);
    expect(puedeExportarElReporte(libro, conPermisos('planilla.reportes.exportar'))).toBe(false);
    expect(puedeExportarElReporte(libro, conPermisos('planilla.reportes.exportar', 'planilla.trabajadores.ver'))).toBe(
      true,
    );
  });
});
