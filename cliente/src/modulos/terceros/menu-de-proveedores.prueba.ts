import { describe, expect, it } from 'vitest';
import { construirMenu } from '@/modulos/core/menu/construir-menu';
import { modulosCliente } from '@/modulos/indice';

const DE_PROVEEDORES = ['/proveedores', '/categorias-de-proveedor', '/cuentas-por-pagar/plazos'];

function rutasCon(...permisos: string[]): string[] {
  return construirMenu(modulosCliente, {
    moduloActivo: () => true,
    puede: (permiso) => permisos.includes(permiso),
    funcionEncendida: () => true,
    esSuperacceso: false,
  }).flatMap((g) => g.secciones.flatMap((s) => s.entradas.map((e) => e.ruta)));
}

const deProveedores = (...permisos: string[]) => rutasCon(...permisos).filter((r) => DE_PROVEEDORES.includes(r));

describe('menú de proveedores', () => {
  it('quien solo ve terceros (una cajera que elige cliente) ve Clientes, no proveedores ni plazos', () => {
    expect(rutasCon('terceros.ver')).toContain('/clientes');
    expect(deProveedores('terceros.ver')).toEqual([]);
  });

  it.each(['proveedores.crear', 'proveedores.editar', 'libro-de-compras.documentos.ver'])(
    'con %s salen Proveedores y Categorías',
    (permiso) => {
      expect(deProveedores('terceros.ver', permiso)).toEqual(['/proveedores', '/categorias-de-proveedor']);
    },
  );

  it('con los documentos por pagar salen además los plazos', () => {
    expect(deProveedores('terceros.ver', 'cuentas-por-pagar.documentos.ver').sort()).toEqual(
      [...DE_PROVEEDORES].sort(),
    );
  });
});
