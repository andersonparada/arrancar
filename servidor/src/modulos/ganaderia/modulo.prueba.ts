import { describe, expect, it } from 'vitest';
import { RESTRICCIONES_DE_PRIVILEGIOS } from '../core/base-datos/privilegios-restringidos.js';
import { moduloGanaderia } from './modulo.js';

const claves = moduloGanaderia.permisos.map(({ clave }) => clave);

describe('el módulo Ganadería', () => {
  it('depende de Parcelas y usa las tablas de Libro de compras e Inventarios', () => {
    expect(moduloGanaderia.dependeDe).toEqual(['parcelas']);
    expect(moduloGanaderia.usaTablasDe).toEqual(['libro-de-compras', 'inventarios']);
  });

  it('cada catálogo declara un permiso por acción y ninguno es solo del superacceso', () => {
    const acciones = ['ver', 'crear', 'editar', 'eliminar', 'importar', 'exportar'];
    for (const recurso of ['fierros', 'razas', 'productos-sanitarios'])
      for (const accion of acciones) expect(claves).toContain(`ganaderia.${recurso}.${accion}`);
    expect(moduloGanaderia.permisos.some((permiso) => permiso.soloSuperacceso)).toBe(false);
    expect(claves.some((clave) => clave.endsWith('.gestionar'))).toBe(false);
  });

  it('la sanidad declara un permiso por acción real, sin editar, y forzar un retiro tiene el suyo', () => {
    for (const accion of ['ver', 'crear', 'anular', 'eliminar'])
      expect(claves).toContain(`ganaderia.sanidad.${accion}`);
    expect(claves).not.toContain('ganaderia.sanidad.editar');
    expect(claves).toContain('ganaderia.retiros.forzar');
  });

  it('los suministros declaran ver, crear y anular: siempre descargan inventario, así que no se eliminan', () => {
    for (const accion of ['ver', 'crear', 'anular']) expect(claves).toContain(`ganaderia.suministros.${accion}`);
    expect(claves).not.toContain('ganaderia.suministros.eliminar');
  });

  it('los conteos declaran ver, crear y anular: un conteo nunca se elimina', () => {
    for (const accion of ['ver', 'crear', 'anular']) expect(claves).toContain(`ganaderia.conteos.${accion}`);
    expect(claves).not.toContain('ganaderia.conteos.eliminar');
  });

  it('la leche declara ver, crear, editar y eliminar, sin gestionar', () => {
    for (const accion of ['ver', 'crear', 'editar', 'eliminar']) expect(claves).toContain(`ganaderia.leche.${accion}`);
  });

  it('los establecimientos solo se exportan: son pocas filas y no se importan', () => {
    expect(claves).toContain('ganaderia.establecimientos.exportar');
    expect(claves).not.toContain('ganaderia.establecimientos.importar');
  });

  it('clasifica todas sus tablas en los privilegios', () => {
    const tablas = Object.keys(RESTRICCIONES_DE_PRIVILEGIOS).filter((tabla) => tabla.startsWith('ganaderia.'));

    expect(tablas.sort()).toEqual([
      'ganaderia.animales',
      'ganaderia.animales_contados',
      'ganaderia.animales_en_lotes',
      'ganaderia.aplicaciones',
      'ganaderia.bajas',
      'ganaderia.cambios_de_identificacion',
      'ganaderia.categorias_de_animales',
      'ganaderia.cierres',
      'ganaderia.compras',
      'ganaderia.conteos',
      'ganaderia.controles_lecheros',
      'ganaderia.destetes_de_camada',
      'ganaderia.diagnosticos',
      'ganaderia.documentos_de_respaldo',
      'ganaderia.entregas_de_leche',
      'ganaderia.establecimientos',
      'ganaderia.fierros',
      'ganaderia.fierros_de_animales',
      'ganaderia.instalaciones',
      'ganaderia.jornadas',
      'ganaderia.lactancias',
      'ganaderia.lineas_de_compras',
      'ganaderia.lineas_de_conteo',
      'ganaderia.lotes',
      'ganaderia.movimientos_de_lote',
      'ganaderia.ordenos',
      'ganaderia.partos',
      'ganaderia.pesajes',
      'ganaderia.pesajes_de_lote',
      'ganaderia.potreros',
      'ganaderia.productos_sanitarios',
      'ganaderia.propiedades_de_animales',
      'ganaderia.razas',
      'ganaderia.razas_sembradas',
      'ganaderia.registros_diarios',
      'ganaderia.servicios',
      'ganaderia.suministros',
      'ganaderia.traslados',
      'ganaderia.ubicaciones',
      'ganaderia.ventas',
    ]);
  });
});
