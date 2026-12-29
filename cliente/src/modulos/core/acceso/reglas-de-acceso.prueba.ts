import { describe, expect, it } from 'vitest';
import type { RouteMeta } from 'vue-router';
import { resolverAcceso, type SesionParaAcceso } from './reglas-de-acceso';

const sesion = (cambios: Partial<SesionParaAcceso> = {}): SesionParaAcceso => ({
  autenticado: true,
  esSuperacceso: false,
  empresa: { id: 'e1' },
  puede: () => true,
  moduloActivo: () => true,
  ...cambios,
});
const ir = (meta: RouteMeta, name = 'pagina') => ({ meta, name, fullPath: '/pagina' });

describe('reglas de acceso', () => {
  it('sin sesión lleva a iniciar sesión y recuerda a dónde iba', () => {
    expect(resolverAcceso(ir({}), sesion({ autenticado: false }))).toEqual({
      name: 'iniciar-sesion',
      query: { volver: '/pagina' },
    });
  });

  it('quien ya inició sesión no vuelve a la pantalla de inicio de sesión', () => {
    expect(resolverAcceso(ir({ publica: true }, 'iniciar-sesion'), sesion())).toEqual({ name: 'inicio' });
  });

  it('con la contraseña temporal solo deja cambiarla, aun sin empresa elegida', () => {
    const pendiente = sesion({ debeCambiarContrasena: true, empresa: null });

    expect(resolverAcceso(ir({ requiereEmpresa: false }, 'elegir-empresa'), pendiente)).toEqual({
      name: 'cambiar-contrasena',
    });
    expect(resolverAcceso(ir({ requiereEmpresa: false }, 'cambiar-contrasena'), pendiente)).toBe(true);
    expect(resolverAcceso(ir({ requiereEmpresa: false }, 'cambiar-contrasena'), sesion())).toEqual({ name: 'inicio' });
  });

  it('sin empresa elegida pide elegirla, salvo en pantallas que no la necesitan', () => {
    expect(resolverAcceso(ir({}), sesion({ empresa: null }))).toEqual({ name: 'elegir-empresa' });
    expect(resolverAcceso(ir({ requiereEmpresa: false }), sesion({ empresa: null }))).toBe(true);
  });

  it('sin el permiso o sin superacceso muestra "sin permiso"', () => {
    expect(resolverAcceso(ir({ permiso: 'roles.ver' }), sesion({ puede: () => false }))).toEqual({
      name: 'sin-permiso',
    });
    expect(resolverAcceso(ir({ soloSuperacceso: true }), sesion())).toEqual({ name: 'sin-permiso' });
  });

  it('una pantalla de un módulo apagado muestra "sin permiso"', () => {
    const sinLibro = sesion({ moduloActivo: (clave) => clave !== 'libro-de-compras' });
    expect(resolverAcceso(ir({ requiereModulo: 'libro-de-compras' }), sinLibro)).toEqual({
      name: 'sin-permiso',
      query: { motivo: 'modulo' },
    });
    expect(resolverAcceso(ir({ requiereModulo: 'libro-de-compras' }), sesion())).toBe(true);
  });

  it('una ruta que pide otro módulo revisa también el suyo', () => {
    const modulos = new Set(['inventarios', 'libro-de-compras']);
    const meta = { permiso: 'inventarios.existencias.ver', requiereModulo: 'libro-de-compras' };
    const sin = (apagado: string) => sesion({ moduloActivo: (clave) => clave !== apagado });
    const rechazo = { name: 'sin-permiso', query: { motivo: 'modulo' } };

    expect(resolverAcceso(ir(meta), sin('inventarios'), modulos)).toEqual(rechazo);
    expect(resolverAcceso(ir(meta), sin('libro-de-compras'), modulos)).toEqual(rechazo);
    expect(resolverAcceso(ir(meta), sesion(), modulos)).toBe(true);
  });

  it('`conAlgunModulo` deja entrar con cualquiera y rechaza sin ninguno', () => {
    const meta = { conAlgunModulo: ['bancos', 'cuentas-por-pagar'] };
    const con = (...activos: string[]) => sesion({ moduloActivo: (clave) => activos.includes(clave) });

    expect(resolverAcceso(ir(meta), con('cuentas-por-pagar'))).toBe(true);
    expect(resolverAcceso(ir(meta), con('planilla'))).toEqual({ name: 'sin-permiso', query: { motivo: 'modulo' } });
  });

  it('una ruta con permiso de un módulo apagado dice «módulo apagado», aunque falte el permiso', () => {
    const modulos = new Set(['ganaderia', 'cultivos']);
    const apagada = sesion({ moduloActivo: (clave) => clave !== 'ganaderia', puede: () => false });
    const meta = { permiso: 'ganaderia.animales.ver' };
    expect(resolverAcceso(ir(meta), apagada, modulos)).toEqual({ name: 'sin-permiso', query: { motivo: 'modulo' } });
  });

  it('una ruta de un módulo activo sin el permiso lleva a «sin permiso» sin motivo', () => {
    const modulos = new Set(['ganaderia']);
    const sinPermiso = sesion({ puede: () => false });
    expect(resolverAcceso(ir({ permiso: 'ganaderia.animales.ver' }), sinPermiso, modulos)).toEqual({
      name: 'sin-permiso',
    });
  });

  it('un prefijo que no es módulo sigue la regla de permiso', () => {
    const sinNada = sesion({ moduloActivo: () => false, puede: () => true });
    expect(resolverAcceso(ir({ permiso: 'roles.ver' }), sinNada, new Set(['ganaderia']))).toBe(true);
  });

  it('una pantalla de una función apagada muestra "sin permiso"', () => {
    const meta = { requiereFuncion: 'cuentas-por-cobrar.funciones.caja' };
    const apagada = { name: 'sin-permiso', query: { motivo: 'funcion' } };
    const encendida = sesion({ funcionEncendida: (clave) => clave === 'cuentas-por-cobrar.funciones.caja' });
    expect(resolverAcceso(ir(meta), sesion({ funcionEncendida: () => false }))).toEqual(apagada);
    expect(resolverAcceso(ir(meta), sesion())).toEqual(apagada);
    expect(resolverAcceso(ir(meta), encendida)).toBe(true);
  });

  it('con todo en regla, entra', () => {
    expect(resolverAcceso(ir({ permiso: 'roles.ver' }), sesion())).toBe(true);
  });
});

describe('permisos adicionales de una ruta', () => {
  const ruta = { meta: { permiso: 'a.ver', ademasPermisos: ['b.ver'] }, name: 'x', fullPath: '/x' };
  const con = (...dados: string[]) => ({
    autenticado: true,
    esSuperacceso: false,
    empresa: {},
    puede: (permiso: string) => dados.includes(permiso),
    moduloActivo: () => true,
  });
  it('exige todos los permisos', () => {
    expect(resolverAcceso(ruta, con('a.ver'))).toEqual({ name: 'sin-permiso' });
    expect(resolverAcceso(ruta, con('a.ver', 'b.ver'))).toBe(true);
  });
});

describe('uno de varios permisos en una ruta', () => {
  const ruta = {
    meta: { algunPermiso: ['a.crear', 'b.crear'] },
    name: 'x',
    fullPath: '/x',
  };
  const con = (...dados: string[]) => ({
    autenticado: true,
    esSuperacceso: false,
    empresa: {},
    puede: (permiso: string) => dados.includes(permiso),
    moduloActivo: () => true,
  });
  it('entra con cualquiera y no entra sin ninguno', () => {
    expect(resolverAcceso(ruta, con('b.crear'))).toBe(true);
    expect(resolverAcceso(ruta, con('a.crear'))).toBe(true);
    expect(resolverAcceso(ruta, con('c.crear'))).toEqual({ name: 'sin-permiso' });
  });
});
