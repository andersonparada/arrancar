import { describe, expect, it } from 'vitest';
import { definicionesModulos } from '../../indice.js';
import type { DefinicionModulo } from './definicion-modulo.js';
import { clavesDe, esDeConsulta, verificarPermisosDeSoporte } from './permisos-de-soporte.js';
import { RegistroModulos } from './registro-modulos.js';

/** Los permisos de escritura de un módulo que no están en ninguna de sus dos listas. */
function sinClasificar(modulo: DefinicionModulo): string[] {
  const { configura = {}, soloEmpresa = {} } = modulo.permisosDeSoporte ?? {};
  const listados = new Set([...clavesDe(configura), ...clavesDe(soloEmpresa)]);
  return modulo.permisos.map((p) => p.clave).filter((clave) => !esDeConsulta(clave) && !listados.has(clave));
}

const modulo = (soporte: DefinicionModulo['permisosDeSoporte']): DefinicionModulo => ({
  clave: 'bancos',
  nombre: 'Bancos',
  descripcion: 'De prueba',
  permisos: [
    { clave: 'bancos.prueba.ver', descripcion: 'Ver' },
    { clave: 'bancos.prueba.crear', descripcion: 'Crear' },
  ],
  permisosDeSoporte: soporte,
});

describe('clasificación de los permisos para soporte', () => {
  it('todo permiso que no es de consulta está clasificado en su módulo', () => {
    expect(definicionesModulos.flatMap(sinClasificar)).toEqual([]);
  });

  it('nombra al permiso que falta, y soporte no lo puede usar', () => {
    const sinLista = modulo(undefined);

    expect(sinClasificar(sinLista)).toEqual(['bancos.prueba.crear']);
    expect(() => new RegistroModulos([sinLista])).not.toThrow();
    expect(new RegistroModulos([sinLista]).soportePuede('bancos.prueba.crear')).toBe(false);
    expect(new RegistroModulos([sinLista]).soportePuede('bancos.prueba.ver')).toBe(true);
  });

  it('soporte usa lo que el módulo marca como configuración', () => {
    const registro = new RegistroModulos([modulo({ configura: { 'bancos.prueba': ['crear'] }, soloEmpresa: {} })]);

    expect(registro.soportePuede('bancos.prueba.crear')).toBe(true);
  });

  it.each([
    ['no declarado', { configura: { 'bancos.otro': ['crear'] }, soloEmpresa: {} }, 'no declara'],
    ['de consulta', { configura: { 'bancos.prueba': ['ver'] }, soloEmpresa: {} }, 'de consulta'],
    [
      'en las dos listas',
      { configura: { 'bancos.prueba': ['crear'] }, soloEmpresa: { 'bancos.prueba': ['crear'] } },
      'dos veces',
    ],
  ])('no arranca con un permiso %s', (_caso, listas, mensaje) => {
    expect(() => verificarPermisosDeSoporte(modulo(listas))).toThrow(mensaje);
  });
});
