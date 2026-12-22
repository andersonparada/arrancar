import { AVISOS, NATURALEZAS } from '../reportes/edicion-de-reportes';

export type Naturalezas = Record<string, string>;

export const OPCIONES_DE_NATURALEZA = Object.entries(NATURALEZAS)
  .map(([valor, texto]) => ({ valor, texto }))
  .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

const comoObjeto = (valor: unknown) => (valor && typeof valor === 'object' ? (valor as Naturalezas) : {});

/** El nombre del aviso; uno que aún no tiene texto se lee con espacios y mayúscula inicial. */
export function nombreDelAviso(aviso: string): string {
  const conocido = AVISOS[aviso];
  if (conocido) return conocido;
  const palabras = aviso.replaceAll('_', ' ');
  return palabras.charAt(0).toUpperCase() + palabras.slice(1);
}

/** Todos los avisos de fábrica con lo que se hereda o guarda encima, por nombre. */
export function avisosConNaturaleza(predeterminado: unknown, actual: Naturalezas) {
  const todos = { ...comoObjeto(predeterminado), ...actual };
  return Object.entries(todos)
    .map(([aviso, naturaleza]) => ({ aviso, naturaleza, nombre: nombreDelAviso(aviso) }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export const naturalezasEscritas = (valor: unknown): Naturalezas => ({ ...comoObjeto(valor) });

/** Resumen de una línea: cuántos avisos se provisionan y cuántos solo se revelan. */
export function formatoDeNaturalezas(valor: unknown): string {
  const naturalezas = Object.values(comoObjeto(valor));
  const provisionan = naturalezas.filter((n) => n === 'obligacion').length;
  return `${provisionan} se provisionan y ${naturalezas.length - provisionan} solo se revelan`;
}
