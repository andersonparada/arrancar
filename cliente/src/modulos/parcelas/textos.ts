/** Nombres de las ventanas y del menú del módulo Parcelas. */

export const NOMBRE_PARCELAS = 'Parcelas';

export const VENTANAS_PARCELAS = {
  tiposDeParcela: {
    titulo: 'Tipos de parcela',
    descripcion: 'Los tipos de parcela de la empresa.',
    nuevo: 'Nuevo tipo de parcela',
    editar: 'Editar tipo de parcela',
  },
  parcelas: {
    titulo: 'Parcelas',
    descripcion: 'Las fincas, potreros y lotes de la empresa, en árbol por localidad.',
    nuevo: 'Nueva parcela',
    editar: 'Editar parcela',
  },
  rentas: {
    titulo: 'Rentas',
    descripcion: 'Las cuotas de renta de los contratos: lo que vence y lo que ya se documentó. Es un recordatorio.',
  },
  // generador: ventanas
} as const;
