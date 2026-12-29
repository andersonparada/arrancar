/** Un elemento XML ya en memoria: ni el escritor ni el lector concatenan o cortan texto a mano. */
export interface NodoXml {
  /** Con su prefijo: `dte:Emisor`. */
  nombre: string;
  atributos: Readonly<Record<string, string>>;
  hijos: readonly NodoXml[];
  texto: string | null;
}

type Contenido = string | readonly NodoXml[];

/** Arma un nodo; un texto como contenido es su valor, una lista son sus hijos. Los atributos indefinidos se omiten. */
export function nodo(
  nombre: string,
  atributos: Readonly<Record<string, string | undefined>> = {},
  contenido: Contenido = [],
): NodoXml {
  const presentes = Object.entries(atributos).filter((par): par is [string, string] => par[1] !== undefined);
  const esTexto = typeof contenido === 'string';
  return {
    nombre,
    atributos: Object.fromEntries(presentes),
    hijos: esTexto ? [] : contenido,
    texto: esTexto ? contenido : null,
  };
}

export const prefijoDe = (nombre: string) => nombre.slice(0, nombre.indexOf(':'));
