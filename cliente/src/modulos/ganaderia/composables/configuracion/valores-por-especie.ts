import { NOMBRES_DE_ESPECIE, type Especie } from '../especies';

/** Un número por especie (días o meses), como lo guardan las variables de Ganadería. */
export type TextosPorEspecie = Record<string, string>;

const nombreDe = (especie: string) => NOMBRES_DE_ESPECIE[especie as Especie] ?? especie;

const comoObjeto = (valor: unknown) => (valor && typeof valor === 'object' ? (valor as Record<string, unknown>) : {});

/** Las especies que se preguntan: las del valor de fábrica y las que ya tengan un dato, por nombre. */
export function especiesDeLaVariable(...valores: unknown[]): { especie: string; nombre: string }[] {
  const claves = new Set(valores.flatMap((valor) => Object.keys(comoObjeto(valor))));
  return [...claves]
    .map((especie) => ({ especie, nombre: nombreDe(especie) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export const textosPorEspecie = (valor: unknown): TextosPorEspecie =>
  Object.fromEntries(Object.entries(comoObjeto(valor)).map(([especie, numero]) => [especie, String(numero)]));

/** Lo que se guarda: la especie en blanco no va (toma el valor del catálogo); `null` si algún número no sirve. */
export function valoresPorEspecie(textos: TextosPorEspecie): Record<string, number> | null {
  const llenos = Object.entries(textos).filter(([, texto]) => texto.trim() !== '');
  if (!llenos.every(([, texto]) => /^[1-9]\d*$/.test(texto.trim()))) return null;
  return Object.fromEntries(llenos.map(([especie, texto]) => [especie, Number(texto)]));
}

export const formatoPorEspecie = (valor: unknown): string =>
  especiesDeLaVariable(valor)
    .map(({ especie, nombre }) => `${nombre}: ${String(comoObjeto(valor)[especie])}`)
    .join(' · ');
