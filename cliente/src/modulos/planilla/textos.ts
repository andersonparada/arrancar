/** Nombres de las ventanas y del menú del módulo Planilla. */

export const NOMBRE_PLANILLA = 'Planilla';

export const VENTANAS_PLANILLA = {
  gruposDePago: {
    titulo: 'Grupos de pago',
    descripcion: 'Los grupos de pago de la empresa.',
    nuevo: 'Nuevo grupo de pago',
    editar: 'Editar grupo de pago',
  },
  reporteDePlanilla: {
    titulo: 'Planilla del período',
    descripcion:
      'Los recibos de una planilla con cada concepto en su columna y los totales; imprime o exporta a Excel.',
  },
  // generador: ventanas
} as const;
