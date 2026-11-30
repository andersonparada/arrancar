/** Nombres de las ventanas y del menú del módulo Multimoneda. */

export const NOMBRE_MULTIMONEDA = 'Multimoneda';

export const VENTANAS_MULTIMONEDA = {
  tiposDeCambio: {
    titulo: 'Tipos de cambio',
    descripcion: 'El tipo de cambio de cada día, en quetzales por una unidad de la moneda.',
  },
  diferencial: {
    titulo: 'Diferencial cambiario',
    descripcion: 'La ganancia o pérdida por tipo de cambio de cada partida en moneda extranjera durante el mes.',
  },
  porRevisar: {
    titulo: 'Operaciones por revisar',
    descripcion:
      'Operaciones en moneda extranjera cuyo tipo de cambio conviene revisar. No se corrige nada desde aquí.',
  },
  // generador: ventanas
} as const;
