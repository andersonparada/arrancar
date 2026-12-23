import { describe, expect, it } from 'vitest';
import { definicionesModulos } from '../../indice.js';
import { CatalogoDePermisosEnRegistro } from '../autorizacion/infraestructura/catalogo-de-permisos-en-registro.js';
import { definirConfiguracion, type DefinicionModulo } from './definicion-modulo.js';
import { establecerRegistroModulos } from './registro-global.js';
import { RegistroModulos } from './registro-modulos.js';
import { cumpleModulos } from './requisito-de-modulos.js';
import { z } from 'zod';

const activos =
  (...claves: string[]) =>
  (clave: string) =>
    claves.includes(clave);

const modulo = (clave: string, extra: Partial<DefinicionModulo> = {}): DefinicionModulo => ({
  clave,
  nombre: clave,
  descripcion: '',
  permisos: [{ clave: `${clave}.ver`, descripcion: '' }],
  ...extra,
});

const variable = (clave: string, requiereModulo?: string) =>
  definirConfiguracion({
    clave,
    descripcion: '',
    esquema: z.boolean(),
    predeterminado: false,
    niveles: ['empresa'],
    requiereModulo,
  });

const granja = modulo('granja', {
  permisos: [
    { clave: 'granja.ver', descripcion: '' },
    { clave: 'granja.alimento.crear', descripcion: '', requiereModulo: 'bodega' },
    { clave: 'granja.venta.crear', descripcion: '', conAlgunModulo: ['ventas', 'libros'] },
  ],
  configuracion: [variable('granja.a.siempre'), variable('granja.a.con_bodega', 'bodega')],
});

const registro = new RegistroModulos([granja, modulo('bodega'), modulo('ventas'), modulo('libros')]);

const clavesDePermisos = (...claves: string[]) => registro.permisosDe(claves).map((p) => p.clave);

describe('cumpleModulos', () => {
  it('sin requisito siempre se cumple', () => {
    expect(cumpleModulos({}, activos())).toBe(true);
  });

  it('`requiereModulo` los exige todos y `conAlgunModulo` se conforma con uno', () => {
    expect(cumpleModulos({ requiereModulo: ['a', 'b'] }, activos('a'))).toBe(false);
    expect(cumpleModulos({ requiereModulo: ['a', 'b'] }, activos('a', 'b'))).toBe(true);
    expect(cumpleModulos({ conAlgunModulo: ['a', 'b'] }, activos('b'))).toBe(true);
    expect(cumpleModulos({ conAlgunModulo: ['a', 'b'] }, activos('c'))).toBe(false);
    expect(cumpleModulos({ requiereModulo: 'a', conAlgunModulo: ['b'] }, activos('b'))).toBe(false);
  });
});

describe('lo que ofrece el registro según los módulos activos', () => {
  it('quita los permisos que piden un módulo apagado', () => {
    expect(clavesDePermisos('granja')).toEqual(['granja.ver']);
    expect(clavesDePermisos('granja', 'bodega', 'libros')).toEqual(
      expect.arrayContaining(['granja.alimento.crear', 'granja.venta.crear']),
    );
  });

  it('quita las variables solo cuando se le dan los módulos activos: lo declarado se sigue leyendo', () => {
    const claves = (modulos?: string[]) => registro.configuracionesDe(modulos).map((v) => v.clave);

    expect(claves(['granja'])).toEqual(['granja.a.siempre']);
    expect(claves()).toContain('granja.a.con_bodega');
    expect(registro.definicionConfiguracion('granja.a.con_bodega')).toBeDefined();
  });

  it('el catálogo de roles tampoco los ofrece, pero el permiso sigue existiendo para lo ya guardado', () => {
    establecerRegistroModulos(registro);
    const catalogo = new CatalogoDePermisosEnRegistro();

    const [grupo] = catalogo.gruposDe(new Set(['granja']));

    expect(grupo?.permisos.map((p) => p.clave)).toEqual(['granja.ver']);
    expect(catalogo.existe('granja.alimento.crear')).toBe(true);
  });
});

describe('validación al arrancar', () => {
  const conRequisito =
    (requisito: object, extra: Partial<DefinicionModulo> = {}) =>
    () =>
      new RegistroModulos([
        modulo('bodega'),
        modulo('granja', { permisos: [{ clave: 'granja.ver', descripcion: '', ...requisito }], ...extra }),
      ]);

  it('rechaza un módulo que no existe, el propio, uno de `dependeDe` y una lista vacía', () => {
    expect(conRequisito({ requiereModulo: 'nada' })).toThrow(/no está registrado/);
    expect(conRequisito({ conAlgunModulo: ['granja'] })).toThrow(/ya garantiza/);
    expect(conRequisito({ requiereModulo: 'bodega' }, { dependeDe: ['bodega'] })).toThrow(/ya garantiza/);
    expect(conRequisito({ conAlgunModulo: [] })).toThrow(/vacío/);
    expect(conRequisito({ requiereModulo: 'bodega' })).not.toThrow();
  });

  it('revisa también las variables', () => {
    const conVariable = () =>
      new RegistroModulos([modulo('granja', { configuracion: [variable('granja.a.b', 'nada')] })]);

    expect(conVariable).toThrow(/granja\.a\.b.*nada/);
  });

  it('un módulo real nunca marca un permiso «.ver»: ocultaría lo ya registrado', () => {
    const marcados = definicionesModulos
      .flatMap((m) => m.permisos)
      .filter((p) => p.clave.endsWith('.ver') && (p.requiereModulo || p.conAlgunModulo));

    expect(marcados).toEqual([]);
  });
});
