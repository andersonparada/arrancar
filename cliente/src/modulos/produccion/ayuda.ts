/**
 * Textos de ayuda de las pantallas de Recetas y producción (el botón «¿Cómo se usa?» y los estados vacíos).
 * Tono: usted, verbo al inicio, frases cortas. Lo que describe la app se comprueba contra el código.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_PRODUCCION = {
  recetas: {
    para: 'Para decir qué lleva cada cosa que se hace aquí y cuándo se hace.',
    pasos: [
      'Cree primero en sus artículos el producto y cada ingrediente.',
      'Pulse «Nueva receta», diga si sale un producto o varios y siga los cuatro pasos.',
      'Pulse «Poner en uso»: una receta sin publicar no se puede usar.',
    ],
  },
  lotes: {
    para: 'Para ver lo que se ha preparado y lo que salió de cada vez.',
    pasos: [
      'Toque un lote para ver qué se usó.',
      'Si se anotó mal y nada se ha usado, ábralo y pulse «Anular».',
      'Si se anotó mal un peso y ya se usó o se vendió, ábralo y pulse «Corregir el peso».',
    ],
  },
  hiceUnLote: {
    para: 'Para anotar lo que preparó: salen los ingredientes de la bodega y entra lo hecho.',
    pasos: [
      'Elija qué preparó.',
      'Escriba cuántos salieron buenos. Si salen varios productos, escriba cuánto usó y cuánto salió de cada uno.',
      'Cambie solo los ingredientes que fueron distintos.',
      'Si algo se echó a perder, pulse «Algo se echó a perder».',
      'Pulse «Guardar lote».',
    ],
  },
  costos: {
    para: 'Para actualizar el costo de lo que se hizo cuando cambia el precio de una compra ya usada.',
    pasos: [
      'Revise en la lista cuánto cambia el costo de cada lote.',
      'Pulse «Poner al día» y confirme.',
      'Si no debía hacerse, pulse «Deshacer» en la puesta al día y escriba por qué.',
    ],
  },
  reportes: {
    para: 'Para ver cuánto costó hacer las cosas y si se gastó de más.',
    pasos: [
      'Toque el reporte que quiere ver.',
      'Elija el período con los botones o escriba las dos fechas.',
      'Pulse «Exportar» para llevarlo a Excel, o «Imprimir».',
    ],
  },
  corregirPeso: {
    para: 'Para pedir que se corrija un peso mal anotado en un lote que ya se usó.',
    pasos: [
      'Escriba el peso correcto solo en lo que está mal.',
      'Diga qué pasó y cómo comprobó el peso; si tiene la boleta, tómele una foto.',
      'Pulse «Pedir la corrección». Otra persona la revisa y la aprueba.',
      'Revise los pesos antes de empezar a contar: lo que ya se contó no se puede corregir.',
    ],
    preguntas: [
      {
        pregunta: '¿Y si olvidé un corte, o anoté mal lo dañado o el peso de lo que entró?',
        respuesta: 'Eso no se corrige aquí: anule el lote y anótelo de nuevo, o pregunte a su contador.',
      },
      {
        pregunta: '¿Y si se perdió producto?',
        respuesta: 'No es un error de peso: anótelo como pérdida, no como corrección.',
      },
    ],
  },
  correcciones: {
    para: 'Para revisar y aprobar las correcciones de peso que se han pedido.',
    pasos: [
      'Toque una corrección por aprobar.',
      'Mire los avisos, quién anotó el lote y cómo se comprobó el peso.',
      'Marque lo que se le pida y pulse «Aprobar», o «Rechazar» con su motivo.',
    ],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_PRODUCCION = {
  recetas: {
    titulo: 'Todavía no hay recetas',
    descripcion: 'Escriba qué lleva lo que se hace aquí, y después anote cada lote en segundos.',
    accion: 'Nueva receta',
  },
  lotes: {
    titulo: 'Todavía no hay lotes',
    descripcion: 'Cuando prepare algo, anótelo con «Hice un lote».',
    accion: 'Hice un lote',
  },
  correcciones: {
    titulo: 'Todavía no hay correcciones de peso',
    descripcion: 'Si se anota mal el peso de un lote que ya se usó, ábralo y pulse «Corregir el peso».',
    accion: 'Ver los lotes',
  },
  // generador: vacios
} satisfies Record<string, VacioDeLista>;
