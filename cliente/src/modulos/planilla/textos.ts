/** Nombres de las ventanas y del menú del módulo Planilla. */

export const NOMBRE_PLANILLA = 'Planilla';

export const VENTANAS_PLANILLA = {
  retenciones: {
    titulo: 'Lo retenido',
    descripcion: 'Lo descontado para terceros y los juzgados que falta entregar.',
  },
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
  conceptos: {
    titulo: 'Conceptos',
    descripcion: 'Ingresos, descuentos, aportes y provisiones que forman el recibo de la planilla.',
    nuevo: 'Nuevo concepto',
    editar: 'Editar concepto',
  },
  datosPatronales: {
    titulo: 'Datos patronales',
    descripcion: 'La inscripción de la empresa en el IGSS, el IRTRA, el INTECAP y el libro de salarios.',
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
    terminarTemporada: 'Terminar temporada',
    terminarTemporadaDescripcion:
      'Termine de una vez la relación de un grupo de personas, por ejemplo al acabar la cosecha. Después liquídelas en una planilla de finiquito.',
  },
  reportes: {
    titulo: 'Reportes de planilla',
    descripcion: 'Elija un reporte, el período que quiere ver y, si lo necesita, imprímalo o llévelo a Excel.',
  },
  reporteDePlanilla: {
    titulo: 'Planilla del período',
    descripcion:
      'Los recibos de una planilla con cada concepto en su columna y los totales; imprime o exporta a Excel.',
  },
  asuetosDeEmpresa: {
    titulo: 'Asuetos de la empresa',
    descripcion:
      'Días que la empresa concede además de los de ley. La planilla los paga aunque no se trabajen; si se trabajan, paga además lo trabajado con 50 % más. El sueldo mensual o quincenal ya incluye el día.',
    nuevo: 'Nuevo asueto de la empresa',
    editar: 'Editar asueto de la empresa',
  },
  saldosIniciales: {
    titulo: 'Saldos iniciales',
    descripcion:
      'Lo que cada persona traía al día de corte de la carga inicial: acumulados para aguinaldo y Bono 14, vacaciones, provisiones e ISR.',
  },
  planillas: {
    titulo: 'Planillas',
    descripcion: 'El pago de cada grupo en cada período: se capturan las novedades, se calcula, se aprueba y se paga.',
    nueva: 'Nueva planilla',
    nuevoFiniquito: 'Nueva planilla de finiquito',
  },
  capturaDeNovedades: {
    titulo: 'Novedades de la planilla',
    descripcion:
      'Marque los días trabajados y las faltas de cada persona y anote horas extra o unidades. Si a mediodía termina su jornada normal, escriba 1 día.',
  },
  diaDeCuadrilla: {
    titulo: 'El día de la cuadrilla',
    descripcion: 'Quién vino y qué hizo cada quien. Cada labor se escribe una sola vez.',
  },
  faltasPorClasificar: {
    titulo: 'Faltas por clasificar',
    descripcion:
      'Quienes faltaron o pidieron permiso en El día de la cuadrilla y todavía no tienen su ausencia anotada.',
  },
  hojaSemanal: {
    titulo: 'Hoja semanal en blanco',
    descripcion: 'La gente de la cuadrilla en el orden de la pantalla, para anotar en papel y pasarlo después.',
  },
  asistenciaDeCuadrilla: {
    titulo: 'Asistencia del día',
    descripcion:
      'Anote quién trabajó hoy, medio día o faltó, con un toque por persona. Si a mediodía termina su jornada normal, escriba 1 día.',
  },
  pagos: {
    titulo: 'Pagos y retiros',
    descripcion: 'Lo que ya se pagó de las planillas y el efectivo que se retiró del banco para pagar jornales.',
    /** Sin Bancos y sin retiros guardados no hay nada que retirar ni que nombrar. */
    tituloSinRetiros: 'Pagos',
    descripcionSinRetiros: 'Lo que ya se pagó de las planillas.',
    nuevoRetiro: 'Retirar efectivo',
  },
  recibosParaFirmar: {
    titulo: 'Recibos para firmar',
    descripcion: 'Entregue el efectivo y marque si cada persona firmó o puso su huella.',
  },
  declaraciones: {
    titulo: 'Declaración del IGSS',
    descripcion:
      'Las cuotas del IGSS, el IRTRA y el INTECAP de cada mes: se preparan con las planillas aprobadas, se presentan y se pagan.',
  },
  isrRetenido: {
    titulo: 'ISR retenido',
    descripcion: 'El ISR que se retuvo a los trabajadores en el mes y su pago a la SAT.',
  },
  descuentos: {
    titulo: 'Descuentos',
    descripcion:
      'Embargos, anticipos, deudas con el patrono y descuentos que la persona autorizó: cada uno se descuenta solo en cada planilla.',
  },
  autorizacionesDeEmbargos: {
    titulo: 'Autorizaciones de embargos',
    descripcion: 'Lo que pide una persona y lo aprueba otra antes de que valga.',
  },
  cuadrillas: {
    titulo: 'Cuadrillas',
    descripcion: 'Los grupos de personas que trabajan juntos, de la empresa o de un contratista.',
    nueva: 'Nueva cuadrilla',
    editar: 'Editar cuadrilla',
  },
  jornadas: {
    titulo: 'Contratistas y gente sin nombre',
    descripcion: 'Lo que hizo cada cuadrilla en el día. Repártalo entre las personas para que se les pague.',
    nueva: 'Anotar jornada',
    repartir: 'Repartir la jornada',
  },
  labores: {
    titulo: 'Labores y precios',
    descripcion: 'El precio es solo salario. El séptimo día y la bonificación se suman aparte.',
    nuevo: 'Nueva labor',
    editar: 'Editar labor',
  },
  bono14: {
    titulo: 'Bono 14',
    descripcion: 'Lo que le toca a cada persona, por qué, y las planillas para pagarlo en julio.',
  },
  // generador: ventanas
} as const;
