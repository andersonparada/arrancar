import { inflateSync } from 'node:zlib';

/** Lee el texto que de verdad quedó en un PDF de pdfkit: sin esto solo se sabe lo que se le pidió escribir. */
const objetosDe = (pdf: string): Map<string, string> =>
  new Map([...pdf.matchAll(/(\d+) 0 obj\n([\s\S]*?)\nendobj/g)].map(([, id, cuerpo]) => [id!, cuerpo!]));

const contenidoDe = (objeto: string): string => {
  const datos = /stream\n([\s\S]*?)\nendstream/.exec(objeto)?.[1];
  return datos === undefined ? '' : inflateSync(Buffer.from(datos, 'latin1')).toString('latin1');
};

const deHex = (hex: string): string =>
  String.fromCharCode(...(hex.match(/.{4}/g) ?? []).map((cuatro) => parseInt(cuatro, 16)));

/** El mapa de glifo a letra de una fuente (`beginbfrange` con la lista de letras de pdfkit). */
function letrasDe(cmap: string): string[] {
  const lista = /beginbfrange\n<0000> <[0-9a-f]{4}> \[([^\]]*)\]/.exec(cmap)?.[1] ?? '';
  return [...lista.matchAll(/<([0-9a-f ]+)>/g)].map(([, hex]) => deHex(hex!.replaceAll(' ', '')));
}

function fuentesDe(pdf: string, objetos: Map<string, string>): Map<string, string[]> {
  const fuentes = new Map<string, string[]>();
  for (const [, nombre, id] of pdf.matchAll(/\/(F\d+) (\d+) 0 R/g)) {
    const cmap = /\/ToUnicode (\d+) 0 R/.exec(objetos.get(id!) ?? '')?.[1];
    fuentes.set(nombre!, letrasDe(contenidoDe(objetos.get(cmap ?? '') ?? '')));
  }
  return fuentes;
}

/** Los renglones escritos en cada página, en el orden en que se dibujaron. */
export function paginasDelPdf(pdf: Buffer): string[][] {
  const texto = pdf.toString('latin1');
  const objetos = objetosDe(texto);
  const fuentes = fuentesDe(texto, objetos);
  return [...objetos.values()]
    .filter((objeto) => /\/Type \/Page\b(?!s)/.test(objeto))
    .map((pagina) => contenidoDe(objetos.get(/\/Contents (\d+) 0 R/.exec(pagina)![1]!)!))
    .map((contenido) => renglonesDe(contenido, fuentes));
}

function renglonesDe(contenido: string, fuentes: Map<string, string[]>): string[] {
  let letras: string[] = [];
  const renglones: string[] = [];
  for (const [, fuente, escrito] of contenido.matchAll(/\/(F\d+) [\d.]+ Tf|\[([^\]]*)\] TJ/g)) {
    if (fuente !== undefined) letras = fuentes.get(fuente) ?? [];
    else {
      const glifos = [...escrito!.matchAll(/<([0-9a-f]+)>/g)].flatMap(([, hex]) => hex!.match(/.{4}/g) ?? []);
      renglones.push(glifos.map((glifo) => letras[parseInt(glifo, 16)] ?? '').join(''));
    }
  }
  return renglones;
}
