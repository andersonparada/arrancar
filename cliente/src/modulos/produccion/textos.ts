/** Nombres de las ventanas y del menú del módulo Recetas y producción. */

export const NOMBRE_PRODUCCION = 'Recetas y producción';

export const VENTANAS_PRODUCCION = {
  hiceUnLote: { titulo: 'Hice un lote', descripcion: 'Anote lo que preparó: salen los ingredientes y entra lo hecho.' },
  lotes: { titulo: 'Lotes', descripcion: 'Lo que se ha preparado y lo que salió de cada vez.' },
  lote: { titulo: 'Lote' },
  corregirPeso: {
    titulo: 'Corregir el peso',
    descripcion: 'Escriba solo lo que está mal. No cambia nada hasta que otra persona lo apruebe.',
  },
  correcciones: {
    titulo: 'Correcciones de peso',
    descripcion: 'Los pesos de un lote que se anotaron mal: quién pidió corregirlos y en qué quedó.',
  },
  costos: {
    titulo: 'Costos por poner al día',
    descripcion: 'Cuando cambia el precio de una compra ya usada, aquí se actualiza el costo de lo que se hizo.',
  },
  recetas: {
    titulo: 'Recetas',
    descripcion: 'Qué lleva cada cosa que se hace aquí y cuándo se hace.',
    nuevo: 'Nueva receta',
    editar: 'Editar receta',
  },
  reportes: {
    titulo: 'Reportes de producción',
    descripcion: 'Lo que costó hacer cada cosa, para consultar, imprimir y exportar.',
  },
  // generador: ventanas
} as const;

export const SE_HACE = {
  por_lote: {
    corto: 'Se hace por lote',
    pregunta: 'Antes, y queda en bodega',
    ayuda: 'Mermelada, concentrado, queso.',
  },
  al_vender: {
    corto: 'Se hace al vender',
    pregunta: 'Al momento de venderlo',
    ayuda: 'Un licuado o un helado preparado: los ingredientes salen al cobrar.',
  },
} as const;

/** Sirve a la carnicería y a la quesería: «sobrante» ya significa otra cosa en la bodega. */
export const CLASES_DE_PRODUCTO = {
  principal: 'Productos buenos',
  subproducto: 'De poco valor (suero, hueso, sebo)',
} as const;

export const QUE_SALE = {
  un_producto: { titulo: 'Un solo producto', ayuda: 'Mermelada, chorizo, molida.' },
  varios: { titulo: 'Varios productos', ayuda: 'Una res en cortes; la leche en queso, crema y suero.' },
} as const;
