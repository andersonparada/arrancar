import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { usarCatalogosDeReporte } from './usar-catalogos-de-reporte';

const permisos = vi.hoisted(() => ({ lista: [] as string[] }));
vi.mock('@/modulos/core/almacenes/sesion', () => ({
  usarSesion: () => ({ puede: (p: string) => permisos.lista.includes(p) }),
}));
vi.mock('../../servicios/depreciacion.api', () => ({ apiDepreciacion: { estado: vi.fn() } }));
vi.mock('../../servicios/clases.api', () => ({ apiClases: { listar: vi.fn() } }));
vi.mock('../../servicios/activos.api', () => ({ apiActivos: { ubicaciones: vi.fn() } }));

describe('catálogos de reporte', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('avisa que no se pueden ver los meses cerrados cuando falta el permiso de depreciación', () => {
    permisos.lista = ['activos-fijos.reportes.ver'];
    expect(usarCatalogosDeReporte().puedeVerMeses).toBe(false);
  });

  it('permite ver los meses con el permiso de depreciación', () => {
    permisos.lista = ['activos-fijos.depreciacion.ver'];
    expect(usarCatalogosDeReporte().puedeVerMeses).toBe(true);
  });
});
