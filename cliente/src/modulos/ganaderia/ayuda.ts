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
  cerdas: {
    para: 'Llevar el servicio, el parto y el destete de las cerdas. Cada cerda se registra como animal; los lechones van en un lote por cabezas.',
    pasos: [
      'Registre cada cerda como animal, con su arete o muesca (si no tiene, uno provisional). Si ya parió, elija «Cerda».',
      'Anote el servicio. A los 18 a 24 días diga si repitió celo.',
      'Al parir, escriba cuántos nacieron vivos y el lote donde quedan. Si ya los había entrado a mano en el lote, anule antes esa entrada.',
      'Si una cerda ya está criando cuando empieza a usar el sistema, abra el lote con la fecha del parto y anote el parto.',
      'Al destetar, escriba cuántos destetó. Si los va a vender el mismo día, anote primero el destete y después la venta.',
      'Las muertes de lechones se anotan en «Muertes del día» del lote.',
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
