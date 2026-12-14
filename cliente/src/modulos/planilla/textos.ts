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
  puestos: {
    titulo: 'Puestos',
    descripcion: 'Lo que normalmente se pacta con quien ocupa cada puesto: cómo se paga, jornada y conceptos.',
    nuevo: 'Nuevo puesto',
    editar: 'Editar puesto',
  },
  trabajadores: {
    titulo: 'Trabajadores',
    descripcion: 'Las personas que trabajan en la empresa, su contrato y cómo se les paga.',
    nuevo: 'Nuevo trabajador',
    editar: 'Editar trabajador',
    altaRapida: 'Alta rápida',
  },
  // generador: ventanas
} as const;
