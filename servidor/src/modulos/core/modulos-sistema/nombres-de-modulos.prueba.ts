import { describe, expect, it } from 'vitest';
import { definicionesModulos } from '../../indice.js';
import type { DefinicionModulo } from './definicion-modulo.js';
import { modulosNombrados, type RequisitoDeModulos } from './requisito-de-modulos.js';

/**
 * Prueba C de MOD-VIS: un permiso o una variable cuya descripción nombra un módulo ajeno declara que lo necesita
 * (`requiereModulo` o `conAlgunModulo`) o figura en la lista de excepciones, que **solo puede encoger**.
 */

/** `<clave del permiso o variable> -> <módulo nombrado>`, agrupadas por el paso que las resuelve. */
const EXCEPCIONES: Record<string, string[]> = {
  'Cultivos: `jornales.origen` lo cambia otro paso': ['cultivos.jornales.origen -> planilla'],
  // Revisada en MOD-VIS-5: «Libro de Inventarios» es un libro legal de Contabilidad, no el módulo.
  'MOD-VIS-5: Contabilidad': ['contabilidad.reportes.ver -> inventarios'],
  'MOD-VIS-6: Bancos': [
    'bancos.aprobaciones.cheques -> cuentas-por-liquidar',
    'bancos.aprobaciones.notas_de_debito -> cuentas-por-liquidar',
    'bancos.aprobaciones.transferencias -> cuentas-por-liquidar',
    'bancos.aprobaciones.niveles -> cuentas-por-pagar',
  ],
  'MOD-VIS-7: Ganadería': ['ganaderia.compras.editar -> libro-de-compras'],
};

const OPCIONALES = definicionesModulos.filter((modulo) => !modulo.esencial);

/** El nombre propio del módulo, con su mayúscula y como palabra completa. */
const nombra = (texto: string, nombre: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}_])${nombre}(?![\\p{L}\\p{N}_])`, 'u').test(texto);

function sinRequisito(
  modulo: DefinicionModulo,
  declarado: RequisitoDeModulos & { clave: string; descripcion: string },
) {
  const garantizados = [modulo.clave, ...(modulo.dependeDe ?? [])];
  const pedidos = modulosNombrados(declarado);
  return OPCIONALES.filter((otro) => !garantizados.includes(otro.clave) && !pedidos.includes(otro.clave))
    .filter((otro) => nombra(declarado.descripcion, otro.nombre))
    .map((otro) => `${declarado.clave} -> ${otro.clave}`);
}

const encontradas = definicionesModulos.flatMap((modulo) =>
  [...modulo.permisos, ...(modulo.configuracion ?? [])].flatMap((declarado) => sinRequisito(modulo, declarado)),
);
const exceptuadas = Object.values(EXCEPCIONES).flat();

describe('permisos y variables que nombran otro módulo', () => {
  it('declaran que lo necesitan', () => {
    expect(encontradas.filter((hallazgo) => !exceptuadas.includes(hallazgo))).toEqual([]);
  });

  it('la lista de excepciones no tiene entradas que ya se resolvieron', () => {
    expect(exceptuadas.filter((excepcion) => !encontradas.includes(excepcion))).toEqual([]);
  });

  it('la lista de excepciones solo puede encoger', () => {
    expect(exceptuadas.length).toBeLessThanOrEqual(7);
  });
});
