import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../compartido/pruebas/dobles-compartidos.js';
import type { RolConPermisos } from '../permisos-efectivos.js';
import { ObtenerPermisosDeUsuario } from './obtener-permisos-de-usuario.js';

const OPERADOR = { usuarioId: 'u', cuentaId: 'c', empresaId: 'e', esSuperacceso: false };

const USUARIO = crypto.randomUUID();

const CATALOGO = [
  { clave: 'granja.ver', descripcion: 'Ver', modulo: 'granja' },
  { clave: 'granja.alimento.crear', descripcion: 'Alimentar', modulo: 'granja', requiereModulo: 'bodega' },
];

function casoDeUso(rol: Partial<RolConPermisos>, directos: string[] = []) {
  const roles = new Map([['r', { rolId: 'r', nombre: 'Dueño', accesoTotal: false, permisos: [], ...rol }]]);
  return new ObtenerPermisosDeUsuario({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    repositorio: {
      buscar: async () => ({ id: 'u2', esSuperacceso: false }),
      pertenenciaEn: async () => ({ enLaCuenta: true, otrasCuentas: 0 }),
    } as never,
    asignaciones: {
      rolesDeLaCuenta: async () => roles,
      delUsuario: async () => ({ rolIds: ['r'], permisos: directos }),
      cambiar: async () => undefined,
    },
    catalogo: { todos: () => CATALOGO, definicionDe: () => undefined },
    empresas: { modulosContratados: async () => ['granja'] } as never,
    modulos: { activos: (claves: string[]) => new Set(claves) } as never,
  });
}

const efectivos = async (rol: Partial<RolConPermisos>, directos: string[] = []) =>
  (await casoDeUso(rol, directos).ejecutar(OPERADOR, USUARIO)).efectivos;

describe('permisos de un usuario con un módulo que falta', () => {
  it('con solo acceso total no sale el que pide un módulo apagado', async () => {
    expect((await efectivos({ accesoTotal: true })).map((p) => p.clave)).toEqual(['granja.ver']);
  });

  it('si un rol o el usuario lo tienen guardado sale como inactivo, sin el origen de acceso total', async () => {
    const porRol = await efectivos({ permisos: ['granja.alimento.crear'] });
    const directo = await efectivos({ accesoTotal: true }, ['granja.alimento.crear']);

    expect(porRol).toMatchObject([{ clave: 'granja.alimento.crear', moduloActivo: false }]);
    expect(directo[1]).toEqual({
      clave: 'granja.alimento.crear',
      descripcion: 'Alimentar',
      modulo: 'granja',
      origenes: [{ tipo: 'directo' }],
      moduloActivo: false,
    });
  });
});
