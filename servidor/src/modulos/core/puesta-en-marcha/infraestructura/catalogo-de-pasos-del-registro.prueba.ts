import { describe, expect, it } from 'vitest';
import type { DefinicionModulo } from '../../modulos-sistema/definicion-modulo.js';
import { RegistroModulos } from '../../modulos-sistema/registro-modulos.js';
import { CatalogoDePasosDelRegistro } from './catalogo-de-pasos-del-registro.js';

const modulo = (clave: string, pasos: string[]): DefinicionModulo => ({
  clave,
  nombre: clave,
  descripcion: '',
  permisos: [{ clave: `${clave}.ver`, descripcion: '' }],
  puestaEnMarcha: pasos.map((paso) => ({
    clave: `${clave}.${paso}`,
    permisos: [`${clave}.ver`],
    hecho: async () => true,
  })),
});

describe('catálogo de pasos del registro de módulos', () => {
  const registro = new RegistroModulos([modulo('core', ['a']), modulo('bancos', ['b', 'c']), modulo('ganado', ['d'])]);
  const catalogo = new CatalogoDePasosDelRegistro(() => registro);

  it('junta los pasos de los módulos activos y deja fuera los de los apagados', () => {
    const claves = catalogo.deLosModulos(new Set(['core', 'bancos'])).map((paso) => paso.clave);

    expect(claves).toEqual(['core.a', 'bancos.b', 'bancos.c']);
  });
});
