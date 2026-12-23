/** Como lo compara la base (`core.nombre_normalizado`): sin tildes, mayúsculas ni espacios de más. */
export const textoNormalizado = (texto: string): string =>
  texto.normalize('NFD').replace(/\p{M}/gu, '').trim().replace(/\s+/g, ' ').toLowerCase();
