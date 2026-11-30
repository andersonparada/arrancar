/** Nombres de las ventanas y del menú del módulo Contabilidad. */

export const NOMBRE_CONTABILIDAD = 'Contabilidad';

export const VENTANAS_CONTABILIDAD = {
  inicio: {
    titulo: 'Inicio de la contabilidad',
    descripcion: 'Desde cuándo lleva contabilidad la empresa, cómo se escriben los códigos de cuenta y quién firma.',
  },
  nomenclatura: {
    titulo: 'Nomenclatura',
    descripcion: 'El catálogo de cuentas de la empresa, en árbol. Solo las cuentas de detalle reciben movimientos.',
  },
  enlaces: {
    titulo: 'Enlaces contables',
    descripcion: 'Qué cuenta usa la contabilidad para cada hecho de los demás módulos (compras, pagos, bancos…).',
  },
  partidas: {
    titulo: 'Partidas',
    descripcion: 'Los asientos del diario: escribirlos, aprobarlos, contabilizarlos, anularlos o reversarlos.',
    nueva: 'Nueva partida',
    editar: 'Editar partida',
    ficha: 'Partida',
  },
  cierre: {
    titulo: 'Cierre de mes',
    descripcion:
      'Revise cada mes antes de cerrarlo, ciérrelo para fijar sus saldos y el número de Diario, o reábralo si hay que corregir.',
  },
  impresiones: {
    titulo: 'Impresión de libros',
    descripcion:
      'Imprima el Diario, el Mayor, el de Inventarios y el de Estados Financieros en las hojas habilitadas, con su folio.',
  },
} as const;

/** Los reportes de contabilidad: título del menú y de la pantalla, y para qué sirven. */
export const REPORTES_DE_CONTABILIDAD = {
  diario: {
    titulo: 'Libro Diario',
    descripcion:
      'Las partidas contabilizadas del rango, en orden de fecha, con sus líneas. Las anuladas se ven marcadas y no suman.',
  },
  mayor: {
    titulo: 'Libro Mayor',
    descripcion: 'Por cuenta: saldo anterior, movimientos con su saldo corrido y saldo final.',
  },
  balance: {
    titulo: 'Balance de comprobación',
    descripcion: 'Saldos iniciales, movimientos y saldos finales de todas las cuentas a una fecha de corte.',
  },
  auxiliar: {
    titulo: 'Auxiliar por tercero',
    descripcion: 'El movimiento de una cuenta separado por cliente, proveedor u otro tercero.',
  },
  hechos: {
    titulo: 'Hechos sin partida',
    descripcion:
      'Lo que los demás módulos registraron y todavía no llegó a la contabilidad: errores, pendientes y eventos sin procesar.',
  },
  origenes: {
    titulo: 'Partidas por origen',
    descripcion: 'Qué partida hizo cada documento de los demás módulos, incluidas las reversas.',
  },
  cuadraturas: {
    titulo: 'Cuadraturas',
    descripcion:
      'Si los saldos de los módulos (compras, pagos, bancos…) coinciden con el Mayor, calculado ahora mismo.',
  },
} as const;

export const NOMBRES_DE_LIBROS = {
  diario: 'Libro Diario',
  mayor: 'Libro Mayor',
  inventarios: 'Libro de Inventarios',
  estados_financieros: 'Libro de Estados Financieros',
} as const;

export const MODOS_DE_IMPRESION = {
  detallado: 'Detallado',
  resumido: 'Resumido por mes y cuenta (con anexo)',
} as const;

export const NATURALEZAS = { deudora: 'Deudora', acreedora: 'Acreedora' } as const;

export const TIPOS_DE_CUENTA = { balance: 'Balance', resultados: 'Resultados' } as const;

export const CLASES_DE_FLUJO = {
  efectivo: 'Efectivo',
  operacion: 'Operación',
  inversion: 'Inversión',
  financiamiento: 'Financiamiento',
  ninguna: 'Ninguna',
} as const;

export const TRATAMIENTOS_FISCALES = {
  no_aplica: 'No aplica',
  deducible: 'Deducible',
  no_deducible: 'No deducible',
  exento: 'Exento',
  costo_de_renta_exenta: 'Costo de renta exenta o no afecta',
  renta_de_capital: 'Renta de capital (intereses, dividendos)',
} as const;

export const TIPOS_DE_PARTIDA = {
  diario: 'Diario',
  ajuste: 'Ajuste',
  reclasificacion: 'Reclasificación',
  apertura: 'Apertura',
  cierre: 'Cierre',
  correccion: 'Corrección',
  automatica: 'Automática',
} as const;

/** Los que una persona puede escribir (la automática nace de otro módulo). */
export const TIPOS_MANUALES_DE_PARTIDA = {
  diario: TIPOS_DE_PARTIDA.diario,
  ajuste: TIPOS_DE_PARTIDA.ajuste,
  reclasificacion: TIPOS_DE_PARTIDA.reclasificacion,
  apertura: TIPOS_DE_PARTIDA.apertura,
  cierre: TIPOS_DE_PARTIDA.cierre,
  correccion: TIPOS_DE_PARTIDA.correccion,
} as const;

export const ESTADOS_DE_PARTIDA = {
  borrador: 'Borrador',
  por_aprobar: 'Por aprobar',
  contabilizada: 'Contabilizada',
  anulada: 'Anulada',
} as const;
