/**
 * Textos de ayuda de las pantallas de Facturación electrónica (el botón «¿Cómo se usa?» y los estados vacíos).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_FACTURACION_FEL = {
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_FACTURACION_FEL = {
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
