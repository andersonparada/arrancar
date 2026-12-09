import { z } from 'zod';
import { medirArbol, type NodoDeFormula } from '../../dominio/formula/arbol.js';
import {
  CODIGO_DE_CONCEPTO,
  FUNCIONES_DE_FORMULA,
  LIMITES_DE_FORMULA,
  OPERADORES_DE_COMPARACION,
  PARAMETROS_DE_FORMULA,
  VARIABLES_DE_FORMULA,
} from '../../dominio/formula/vocabulario.js';

const hojas = [
  z.object({ tipo: z.literal('numero'), escalado: z.string().regex(/^\d{1,30}$/) }).strict(),
  z.object({ tipo: z.literal('variable'), nombre: z.enum(VARIABLES_DE_FORMULA) }).strict(),
  z.object({ tipo: z.literal('concepto'), codigo: z.string().regex(CODIGO_DE_CONCEPTO) }).strict(),
  z
    .object({
      tipo: z.literal('parametro'),
      clave: z.string().refine((clave) => PARAMETROS_DE_FORMULA.includes(clave)),
    })
    .strict(),
] as const;

/** El esquema de un nodo que puede tener hasta `niveles` niveles por debajo: la profundidad se limita al construirlo. */
function esquemaDeNivel(niveles: number): z.ZodType<NodoDeFormula> {
  const hoja = z.discriminatedUnion('tipo', hojas);
  if (niveles <= 0) return hoja as z.ZodType<NodoDeFormula>;
  const hijo = esquemaDeNivel(niveles - 1);
  const comparacion = z
    .object({ operador: z.enum(OPERADORES_DE_COMPARACION), izquierda: hijo, derecha: hijo })
    .strict();
  return z.union([
    hoja,
    z
      .object({ tipo: z.literal('operacion'), operador: z.enum(['+', '-', '*', '/']), izquierda: hijo, derecha: hijo })
      .strict(),
    z
      .object({
        tipo: z.literal('llamada'),
        funcion: z.enum(FUNCIONES_DE_FORMULA),
        argumentos: z.array(hijo).min(2).max(LIMITES_DE_FORMULA.nodos),
      })
      .strict(),
    z.object({ tipo: z.literal('si'), condicion: comparacion, entonces: hijo, sino: hijo }).strict(),
  ]) as z.ZodType<NodoDeFormula>;
}

const esquemaDelArbol = esquemaDeNivel(LIMITES_DE_FORMULA.profundidad - 1);

/**
 * Lee el árbol que viene de la base: forma exacta, profundidad y cantidad de nodos acotadas (S8).
 * @throws Error si el JSON no es un árbol que el analizador haya podido producir.
 */
export function leerArbolDeFormula(json: unknown): NodoDeFormula {
  const arbol = esquemaDelArbol.parse(json);
  if (medirArbol(arbol).nodos > LIMITES_DE_FORMULA.nodos)
    throw new Error('El árbol de la fórmula tiene demasiados nodos.');
  return arbol;
}
