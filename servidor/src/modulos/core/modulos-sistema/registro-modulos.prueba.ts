import { describe, expect, it } from 'vitest';
import { ModuloEnUso } from './errores.js';
import type { DefinicionModulo } from './definicion-modulo.js';
import { RegistroModulos } from './registro-modulos.js';

const modulo = (clave: string, extra: Partial<DefinicionModulo> = {}): DefinicionModulo => ({
  clave,
  nombre: clave.charAt(0).toUpperCase() + clave.slice(1),
  descripcion: '',
  permisos: [{ clave: `${clave}.ver`, descripcion: '' }],
  ...extra,
});

const crearRegistro = () =>
  new RegistroModulos([
    modulo('core', { esencial: true }),
    modulo('bancos'),
    modulo('caja-chica', { dependeDe: ['bancos'] }),
    modulo('moneda-extranjera'),
  ]);

describe('RegistroModulos', () => {
  it('incluye siempre los esenciales e ignora claves desconocidas', () => {
    const activos = crearRegistro().resolverActivos(['bancos', 'modulo-borrado']);
    expect([...activos].sort()).toEqual(['bancos', 'core']);
  });

  it('no permite activar un módulo sin sus dependencias', () => {
    const registro = crearRegistro();
    expect(() => registro.validarActivacion('caja-chica', new Set(['core']))).toThrow(/depende de: Bancos/);
    expect(() => registro.validarActivacion('caja-chica', new Set(['core', 'bancos']))).not.toThrow();
  });

  it('no permite desactivar un módulo del que depende otro activo', () => {
    const registro = crearRegistro();
    expect(() => registro.validarDesactivacion('bancos', new Set(['core', 'bancos', 'caja-chica']))).toThrow(
      ModuloEnUso,
    );
    expect(() => registro.validarDesactivacion('bancos', new Set(['core', 'bancos']))).not.toThrow();
  });

  it('no permite desactivar un módulo esencial', () => {
    expect(() => crearRegistro().validarDesactivacion('core', new Set(['core']))).toThrow(/esencial/);
  });

  it('encuentra el módulo dueño de un permiso', () => {
    expect(crearRegistro().moduloDelPermiso('caja-chica.ver')).toBe('caja-chica');
    expect(crearRegistro().moduloDelPermiso('no.existe')).toBeUndefined();
  });

  it('separa los permisos que solo puede tener el superacceso', () => {
    const registro = new RegistroModulos([
      modulo('core', {
        esencial: true,
        permisos: [
          { clave: 'core.usuarios.ver', descripcion: '' },
          { clave: 'core.configuracion.ver', descripcion: '', soloSuperacceso: true },
        ],
      }),
    ]);

    const restringidos = registro.permisosDeSuperacceso(['core']);
    expect(restringidos.map((p) => p.clave)).toEqual(['core.configuracion.ver']);
  });

  it('calcula los recursos que el usuario puede asignar según su permiso', () => {
    const alcance = { recurso: 'ganado.lotes', tablaDeAccesos: 'a.b', tablaDelRegistro: 'a.c', columna: 'lote_id' };
    const registro = new RegistroModulos([
      modulo('ganado', {
        permisos: [
          { clave: 'ganado.ver-todos', descripcion: '' },
          { clave: 'ganado.asignar', descripcion: '' },
        ],
        recursosConAlcance: [
          {
            clave: 'ganado.lotes',
            descripcion: '',
            permisoVerTodos: 'ganado.ver-todos',
            permisoAsignar: 'ganado.asignar',
            alcance,
          },
        ],
      }),
    ]);

    expect(registro.recursosParaAsignar(['ganado'], new Set(['ganado.asignar']))).toEqual(['ganado.lotes']);
    expect(registro.recursosParaAsignar(['ganado'], new Set(['ganado.ver-todos']))).toEqual([]);
    expect(registro.recursosParaAsignar([], new Set(['ganado.asignar']))).toEqual([]);
  });

  it('falla al arrancar si el permiso de asignar de un recurso no lo declara su módulo', () => {
    const alcance = { recurso: 'ganado.lotes', tablaDeAccesos: 'a.b', tablaDelRegistro: 'a.c', columna: 'lote_id' };
    const definicion = modulo('ganado', {
      permisos: [{ clave: 'ganado.ver-todos', descripcion: '' }],
      recursosConAlcance: [
        {
          clave: 'ganado.lotes',
          descripcion: '',
          permisoVerTodos: 'ganado.ver-todos',
          permisoAsignar: 'ganado.asignar',
          alcance,
        },
      ],
    });

    expect(() => new RegistroModulos([definicion])).toThrow(/ganado\.asignar/);
  });

  it('falla al arrancar si un módulo depende de otro que no está instalado', () => {
    expect(() => new RegistroModulos([modulo('caja-chica', { dependeDe: ['bancos'] })])).toThrow(/no está registrado/);
  });

  it('falla al arrancar si un módulo usa las tablas de otro que no está instalado', () => {
    expect(() => new RegistroModulos([modulo('ventas', { usaTablasDe: ['bancos'] })])).toThrow(
      /usa las tablas de "bancos"/,
    );
  });

  it('usaTablasDe no obliga a activar ni a conservar activo al otro módulo', () => {
    const registro = new RegistroModulos([
      modulo('core', { esencial: true }),
      modulo('bancos'),
      modulo('ventas', { usaTablasDe: ['bancos'] }),
    ]);
    expect(() => registro.validarActivacion('ventas', new Set(['core']))).not.toThrow();
    expect(() => registro.validarDesactivacion('bancos', new Set(['core', 'bancos', 'ventas']))).not.toThrow();
  });

  it('un módulo activo puede impedir por sus datos desactivar otro, esté o no activo él', async () => {
    const registro = new RegistroModulos([
      modulo('core', { esencial: true }),
      modulo('bancos'),
      modulo('ventas', { usaTablasDe: ['bancos'], impedimentosAlDesactivar: { bancos: async () => 'la caja sigue.' } }),
    ]);

    await expect(registro.validarDatosAlDesactivar('bancos', new Set(['bancos', 'ventas']), 'c1')).rejects.toThrow(
      /No se puede desactivar Bancos: la caja sigue\./,
    );
    await expect(registro.validarDatosAlDesactivar('bancos', new Set(['bancos']), 'c1')).rejects.toThrow(
      /la caja sigue/,
    );
  });

  it('falla si un módulo se registra dos veces', () => {
    expect(() => new RegistroModulos([modulo('bancos'), modulo('bancos')])).toThrow(/dos veces/);
  });
  describe('recursos sensibles de la auditoría', () => {
    const conSensible = (extra: Partial<DefinicionModulo> = {}) =>
      modulo('planilla', {
        permisos: [{ clave: 'planilla.montos.ver', descripcion: '' }],
        recursosSensibles: [{ recurso: 'planilla.trabajadores', permisoParaVer: 'planilla.montos.ver' }],
        ...extra,
      });

    it('encuentra el permiso que exige un recurso sensible', () => {
      const registro = new RegistroModulos([conSensible()]);

      expect(registro.permisoDelRecursoSensible('planilla.trabajadores')).toBe('planilla.montos.ver');
      expect(registro.permisoDelRecursoSensible('planilla.otro')).toBeUndefined();
    });

    it('falla al arrancar si el permiso no lo declara el módulo', () => {
      const recursosSensibles = [{ recurso: 'planilla.trabajadores', permisoParaVer: 'otro.ver' }];

      expect(() => new RegistroModulos([conSensible({ recursosSensibles })])).toThrow(/otro\.ver/);
    });

    it('falla al arrancar si el recurso es de otro módulo o está repetido', () => {
      const ajeno = [{ recurso: 'bancos.cuentas', permisoParaVer: 'planilla.montos.ver' }];
      const repetido = [...(conSensible().recursosSensibles ?? []), ...(conSensible().recursosSensibles ?? [])];

      expect(() => new RegistroModulos([conSensible({ recursosSensibles: ajeno })])).toThrow(/debe empezar con/);
      expect(() => new RegistroModulos([conSensible({ recursosSensibles: repetido })])).toThrow(/dos veces/);
    });
  });
});
