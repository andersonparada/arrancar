/** Cómo se dice una suma de lo escrito: con una cifra mal escrita no hay suma que mostrar. Sin Vue. */

import { formatearMonto } from './formato';

export const textoDeLaSuma = (suma: string | null, moneda?: string): string =>
  suma === null ? 'revise los montos marcados' : formatearMonto(suma, moneda);
