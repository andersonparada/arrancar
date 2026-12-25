import { describe, expect, it } from 'vitest';
import { z, type ZodType } from 'zod';
import { definirConfiguracion } from '../../modulos-sistema/definicion-modulo.js';
import { conEtiquetas } from '../../modulos-sistema/etiquetas-de-configuracion.js';
import { controlDeLaVariable } from './control-de-la-variable.js';

const variable = (esquema: ZodType) =>
  definirConfiguracion({
    clave: 'prueba.grupo.nombre',
    descripcion: 'Variable de prueba.',
    esquema,
    predeterminado: null,
    niveles: ['empresa'],
  });

describe('control de una variable según su esquema', () => {
  it.each([
    [z.boolean(), 'si_no'],
    [z.number().int().min(1).nullable(), 'numero'],
    [z.string().trim().max(5), 'texto'],
    [z.string().transform((texto) => texto.toLowerCase()), 'texto'],
    [z.iso.date().nullable(), 'fecha'],
    [z.array(z.number()), 'otro'],
    [z.record(z.string(), z.number()), 'otro'],
    [z.union([z.literal(1), z.string()]), 'otro'],
  ])('%#: se edita como %s', (esquema, tipo) => {
    expect(controlDeLaVariable(variable(esquema))).toEqual({ tipo });
  });

  it('las opciones de una enumeración salen del esquema, con su etiqueta o su valor', () => {
    const [con] = conEtiquetas([variable(z.enum(['a', 'b']).default('a'))], { 'prueba.grupo.nombre': { a: 'La A' } });

    expect(controlDeLaVariable(con!)).toEqual({
      tipo: 'opcion',
      opciones: [
        { valor: 'a', etiqueta: 'La A' },
        { valor: 'b', etiqueta: 'b' },
      ],
    });
  });

  it('una unión de literales conserva el tipo de cada valor', () => {
    const control = controlDeLaVariable(variable(z.union([z.literal(30), z.literal('reales')])));

    expect(control).toMatchObject({ tipo: 'opcion', opciones: [{ valor: 30 }, { valor: 'reales' }] });
  });

  it('una lista de una enumeración permite marcar varias', () => {
    const control = controlDeLaVariable(variable(z.array(z.enum(['x', 'y'])).min(1)));

    expect(control).toMatchObject({ tipo: 'opciones', opciones: [{ valor: 'x' }, { valor: 'y' }] });
  });

  it('una etiqueta de una variable que no existe detiene el arranque', () => {
    expect(() => conEtiquetas([], { 'prueba.no.existe': {} })).toThrow('prueba.no.existe');
  });
});
