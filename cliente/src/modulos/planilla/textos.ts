/** Nombres de las ventanas y del menú del módulo Planilla. */

export const NOMBRE_PLANILLA = 'Planilla';

export const VENTANAS_PLANILLA = {
  gruposDePago: {
    titulo: 'Grupos de pago',
    descripcion: 'Los grupos de pago de la empresa.',
    nuevo: 'Nuevo grupo de pago',
    editar: 'Editar grupo de pago',
  },
  conceptos: {
    titulo: 'Conceptos',
    descripcion: 'Ingresos, descuentos, aportes y provisiones que forman el recibo de la planilla.',
    nuevo: 'Nuevo concepto',
    editar: 'Editar concepto',
  },
  datosPatronales: {
    titulo: 'Datos patronales',
    descripcion: 'La inscripción de la empresa en el IGSS, el INTECAP y el libro de salarios.',
  },
  fiestasLocales: {
    titulo: 'Fiestas locales',
    descripcion: 'La feria o fiesta de cada localidad: la planilla la paga como asueto.',
    nueva: 'Nueva fiesta local',
    editar: 'Editar fiesta local',
  },
  asuetosDeEmpresa: {
    titulo: 'Asuetos de la empresa',
    descripcion: 'Los días que la empresa concede además de los de ley: la planilla los paga como asueto.',
    nuevo: 'Nuevo asueto de la empresa',
    editar: 'Editar asueto de la empresa',
  },
  // generador: ventanas
} as const;
