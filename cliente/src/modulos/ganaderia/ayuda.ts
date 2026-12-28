/**
 * Textos de ayuda de las pantallas de Ganadería (el botón «¿Cómo se usa?» y los estados vacíos).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_GANADERIA = {
  instalaciones: {
    para: 'Anotar los corrales, galpones, porquerizas, apriscos, establos y demás lugares de cada finca y ver cuántas cabezas hay en cada uno. Es opcional. Los potreros se registran aparte: se crean en Parcelas y se completan en «Potreros».',
    pasos: [
      'Pulse «Nueva instalación» y elija la finca, el nombre y el tipo.',
      'Anote cuántas cabezas caben, si quiere que se le avise al pasarse.',
      'Al registrar o corregir un lote de esa finca, elija la instalación donde está.',
    ],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_GANADERIA = {
  instalaciones: {
    titulo: 'Todavía no hay instalaciones',
    descripcion:
      'Si su finca tiene corrales, galpones, porquerizas, apriscos o establos, anótelos para decir en cuál está cada lote. Los potreros se registran aparte, en «Potreros».',
    accion: 'Crear la primera',
  },
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
