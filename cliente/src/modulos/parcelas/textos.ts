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
    descripcion: 'Las fincas y sus parcelas, en árbol por localidad.',
    nuevo: 'Nueva parcela',
    editar: 'Editar parcela',
  },
  plano: {
    titulo: 'Plano de la finca',
    descripcion: 'Las parcelas dibujadas de cada finca, en un solo plano.',
  },
  contratos: {
    titulo: 'Contratos de tenencia',
    descripcion: 'Arrendamientos, usufructos, comodatos y aparcerías de las parcelas, recibidos u otorgados.',
    nuevo: 'Nuevo contrato',
    editar: 'Editar contrato',
  },
  rentas: {
    titulo: 'Rentas',
    descripcion: 'Las cuotas de renta de los contratos: lo que vence y lo que ya se documentó. Es un recordatorio.',
  },
  // generador: ventanas
} as const;
