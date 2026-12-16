import { describe, expect, it } from 'vitest';
import type { DefinicionModulo } from './definicion-modulo.js';
import type { DefinicionPasoDePuestaEnMarcha } from './definicion-paso-de-puesta-en-marcha.js';
import { RegistroModulos } from './registro-modulos.js';

const modulo = (clave: string, extra: Partial<DefinicionModulo> = {}): DefinicionModulo => ({
  clave,
  nombre: clave,
  descripcion: '',
  permisos: [
    { clave: `${clave}.ver`, descripcion: '' },
    { clave: `${clave}.crear`, descripcion: '' },
  ],
  ...extra,
});

const paso = (clave: string, permisos: string[]): DefinicionPasoDePuestaEnMarcha => ({
  clave,
  permisos,
  hecho: async () => true,
});

/** Un core esencial, una dependencia (`bancos`) y un módulo ajeno (`ganado`), para probar a quién se le puede pedir. */
const registroCon = (propio: DefinicionModulo): RegistroModulos =>
  new RegistroModulos([modulo('core', { esencial: true }), modulo('bancos'), modulo('ganado'), propio]);

describe('validación de los pasos de puesta en marcha', () => {
  it('acepta permisos propios, de core y de una dependencia', () => {
    const propio = modulo('ventas', {
      dependeDe: ['bancos'],
      puestaEnMarcha: [paso('ventas.cajas', ['ventas.ver', 'core.ver', 'bancos.crear'])],
    });

    expect(() => registroCon(propio)).not.toThrow();
  });

  it('exige que la clave empiece con la del módulo', () => {
    const propio = modulo('ventas', { puestaEnMarcha: [paso('bancos.cajas', ['ventas.ver'])] });

    expect(() => registroCon(propio)).toThrow(/debe empezar con "ventas\."/);
  });

  it('no admite una clave repetida', () => {
    const propio = modulo('ventas', {
      puestaEnMarcha: [paso('ventas.cajas', ['ventas.ver']), paso('ventas.cajas', ['ventas.ver'])],
    });

    expect(() => registroCon(propio)).toThrow(/dos veces/);
  });

  it('rechaza un permiso que ningún módulo declara', () => {
    const propio = modulo('ventas', { puestaEnMarcha: [paso('ventas.cajas', ['ventas.ver', 'ventas.fantasma'])] });

    expect(() => registroCon(propio)).toThrow(/ningún módulo declara/);
  });

  it('rechaza un permiso de un módulo que no es suyo, ni de core, ni esencial, ni su dependencia (S-3)', () => {
    const propio = modulo('ventas', { puestaEnMarcha: [paso('ventas.cajas', ['ventas.ver', 'ganado.ver'])] });

    expect(() => registroCon(propio)).toThrow(/"ganado\.ver" del módulo "ganado"/);
  });

  it('acepta permisos de un módulo esencial aunque no sea core', () => {
    const esencial = modulo('empresas', { esencial: true });
    const propio = modulo('ventas', { puestaEnMarcha: [paso('ventas.cajas', ['empresas.ver', 'empresas.crear'])] });

    expect(() => new RegistroModulos([modulo('core', { esencial: true }), esencial, propio])).not.toThrow();
  });

  it('exige al menos un permiso `.ver` (S-1)', () => {
    const propio = modulo('ventas', { puestaEnMarcha: [paso('ventas.cajas', ['ventas.crear'])] });

    expect(() => registroCon(propio)).toThrow(/permiso `\.ver`/);
  });
});
