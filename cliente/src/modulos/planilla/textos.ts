/** Nombres de las ventanas y del menú del módulo Planilla. */

export const NOMBRE_PLANILLA = 'Planilla';

export const VENTANAS_PLANILLA = {
  gruposDePago: {
    titulo: 'Grupos de pago',
    descripcion: 'Los grupos de pago de la empresa.',
    nuevo: 'Nuevo grupo de pago',
    editar: 'Editar grupo de pago',
  },
  parametrosLegales: {
    titulo: 'Parámetros legales',
    descripcion:
      'Las cifras de la ley que usa la planilla, con la fecha desde la que rigen. Soporte las agrega; una cifra cargada no se borra, se corrige con otra.',
  },
  // generador: ventanas
} as const;
