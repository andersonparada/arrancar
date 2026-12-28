import { NOMBRES_DE_CAUSA } from './textos-de-salidas';

/** Las categorías de hembras que pueden parir: solo en ellas se ofrece la complicación del parto. */
const CATEGORIAS_QUE_PAREN: ReadonlySet<string> = new Set([
  ...['novilla', 'vaca', 'borrega', 'oveja', 'cabra_de_reemplazo', 'cabra', 'yegua', 'burra'],
  ...['primeriza', 'cerda'],
]);

/** Si entre esas categorías alguna pare; sin saber cuáles son (todavía no se eligió), no se descarta. */
export const puedeParir = (categorias: readonly string[]): boolean =>
  !categorias.length || categorias.some((categoria) => CATEGORIAS_QUE_PAREN.has(categoria));

/** Las causas de muerte que se ofrecen para esas categorías, por nombre. */
export const opcionesDeCausa = (categorias: readonly string[]): { valor: string; texto: string }[] =>
  Object.entries(NOMBRES_DE_CAUSA)
    .filter(([valor]) => valor !== 'parto' || puedeParir(categorias))
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

/** Los lechones mueren sobre todo aplastados por la cerda: se ofrece anotarlo con un toque. */
export const puedenSerAplastados = (categorias: readonly string[]): boolean => categorias.includes('lechon');

export const APLASTADO = { causa: 'accidente', detalle: 'Aplastado' } as const;
