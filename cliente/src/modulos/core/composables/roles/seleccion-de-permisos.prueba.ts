import { describe, expect, it } from 'vitest';
import type { GrupoPermisos, Rol } from '../../servicios/roles.api';
import { copiaDeRol, filtrarCatalogo, marcarVerYExportar } from './seleccion-de-permisos';

const permiso = (clave: string, descripcion: string, reservado?: boolean) => ({ clave, descripcion, reservado });
const CATALOGO: GrupoPermisos[] = [
  {
    modulo: 'planilla',
    nombre: 'Planilla',
    permisos: [
      permiso('planilla.trabajadores.ver', 'Ver los trabajadores'),
      permiso('planilla.trabajadores.crear', 'Crear trabajadores'),
      permiso('planilla.trabajadores.exportar', 'Exportar trabajadores a Excel'),
      permiso('planilla.grupos-de-pago.ver-todos', 'Ver todos los grupos de pago'),
      permiso('planilla.embargos.ver', 'Ver los embargos', true),
      permiso('planilla.embarazo-y-lactancia.ver', 'Ver avisos (dato de salud)', true),
    ],
  },
  { modulo: 'core', nombre: 'General', permisos: [permiso('usuarios.ver', 'Ver usuarios')] },
];
const claves = (grupos: GrupoPermisos[]) => grupos.flatMap((g) => g.permisos.map((p) => p.clave));

describe('filtrarCatalogo', () => {
  it('sin búsqueda deja todo', () => {
    expect(filtrarCatalogo(CATALOGO, '  ')).toBe(CATALOGO);
  });

  it('busca en la descripción, la clave y el módulo, sin tildes, con todas las palabras', () => {
    expect(claves(filtrarCatalogo(CATALOGO, 'EXCEL planilla'))).toEqual(['planilla.trabajadores.exportar']);
    expect(claves(filtrarCatalogo(CATALOGO, 'usuarios'))).toEqual(['usuarios.ver']);
    expect(filtrarCatalogo(CATALOGO, 'ganado')).toEqual([]);
  });
});

describe('marcarVerYExportar', () => {
  it('marca ver y exportar, sin salud, embargos, alcances ni acciones que escriben', () => {
    expect(marcarVerYExportar([], CATALOGO)).toEqual([
      'planilla.trabajadores.ver',
      'planilla.trabajadores.exportar',
      'usuarios.ver',
    ]);
  });

  it('solo suma: conserva lo marcado a mano, incluso lo reservado', () => {
    const marcados = ['planilla.embargos.ver', 'usuarios.ver'];

    expect(marcarVerYExportar(marcados, filtrarCatalogo(CATALOGO, 'usuarios'))).toEqual(marcados);
  });
});

describe('copiaDeRol', () => {
  const rol: Rol = {
    id: 'r1',
    nombre: 'Oficina',
    descripcion: null,
    accesoTotal: false,
    permisos: ['usuarios.ver', 'bancos.bancos.ver'],
    totalUsuarios: 2,
  };

  it('es un rol nuevo con solo lo que hoy se puede asignar', () => {
    expect(copiaDeRol(rol, CATALOGO)).toMatchObject({
      rolId: null,
      nombre: 'Copia de Oficina',
      copiaDe: 'Oficina',
      descripcion: '',
      permisos: ['usuarios.ver'],
    });
  });

  it('el nombre no pasa de 60 letras', () => {
    expect(copiaDeRol({ ...rol, nombre: 'x'.repeat(60) }, CATALOGO).nombre).toHaveLength(60);
  });
});

describe('copiar un rol con permisos que hoy no se ofrecen', () => {
  it('cuenta cuántos quedaron fuera', () => {
    const rol = {
      nombre: 'Oficina',
      accesoTotal: false,
      permisos: ['usuarios.ver', 'ventas.de-modulo-apagado'],
    } as Rol;
    expect(copiaDeRol(rol, CATALOGO)).toMatchObject({ permisos: ['usuarios.ver'], sinCopiar: 1 });
  });
});
