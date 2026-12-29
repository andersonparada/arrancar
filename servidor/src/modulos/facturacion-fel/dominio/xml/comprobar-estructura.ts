import { XmlDeDteNoValido } from './errores.js';
import type { Elemento, Hijo } from './estructura.js';
import type { NodoXml } from './nodo.js';

const fallar = (detalle: string): never => {
  throw new XmlDeDteNoValido(`El XML no tiene la estructura esperada: ${detalle}.`);
};

function comprobarAtributos(nodo: NodoXml, { atributos = [], opcionales = [] }: Elemento): void {
  const presentes = Object.keys(nodo.atributos);
  const falta = atributos.find((nombre) => !presentes.includes(nombre));
  if (falta) fallar(`a ${nodo.nombre} le falta ${falta}`);
  const sobra = presentes.find((nombre) => !atributos.includes(nombre) && !opcionales.includes(nombre));
  if (sobra) fallar(`${nodo.nombre} trae el atributo desconocido ${sobra}`);
}

function comprobarValoresFijos(nodo: NodoXml, { fijos = {}, valor }: Elemento): void {
  const distinto = Object.keys(fijos).find((nombre) => nodo.atributos[nombre] !== fijos[nombre]);
  if (distinto) fallar(`${nodo.nombre} solo admite ${fijos[distinto]} en ${distinto}`);
  if (valor !== undefined && nodo.texto !== valor) fallar(`${nodo.nombre} solo admite ${valor}`);
}

/** Cuántos hijos seguidos, desde `inicio`, son de este tipo. */
function seguidos(hijos: readonly NodoXml[], inicio: number, nombre: string): number {
  let fin = inicio;
  while (hijos[fin]?.nombre === nombre) fin += 1;
  return fin - inicio;
}

const CANTIDAD_VALIDA: Readonly<Record<Hijo['veces'], (n: number) => boolean>> = {
  uno: (n) => n === 1,
  opcional: (n) => n <= 1,
  varios: (n) => n >= 1,
};

function comprobarHijos(nodo: NodoXml, hijos: readonly Hijo[]): void {
  let posicion = 0;
  for (const { elemento, veces } of hijos) {
    const cuantos = seguidos(nodo.hijos, posicion, elemento.nombre);
    if (!CANTIDAD_VALIDA[veces](cuantos)) fallar(`${elemento.nombre} falta o está repetido en ${nodo.nombre}`);
    for (const hijo of nodo.hijos.slice(posicion, posicion + cuantos)) comprobarEstructura(hijo, elemento);
    posicion += cuantos;
  }
  const sobrante = nodo.hijos[posicion];
  if (sobrante) fallar(`${sobrante.nombre} no va ahí, dentro de ${nodo.nombre}`);
}

/**
 * Rechaza elementos repetidos, desconocidos o fuera de lugar. Sirve igual a lo que se escribe y a lo que se lee.
 * @throws XmlDeDteNoValido
 */
export function comprobarEstructura(nodo: NodoXml, elemento: Elemento): void {
  if (nodo.nombre !== elemento.nombre) fallar(`se esperaba ${elemento.nombre} y vino ${nodo.nombre}`);
  comprobarAtributos(nodo, elemento);
  comprobarValoresFijos(nodo, elemento);
  if (elemento.texto) {
    if (nodo.hijos.length > 0) fallar(`${nodo.nombre} solo lleva texto`);
    return;
  }
  if (nodo.texto?.trim()) fallar(`${nodo.nombre} no lleva texto`);
  comprobarHijos(nodo, elemento.hijos ?? []);
}
