/**
 * Textos de ayuda de las pantallas de Recetas y producción (el botón «¿Cómo se usa?» y los estados vacíos).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_PRODUCCION = {
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_PRODUCCION = {
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
