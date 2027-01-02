export const VENTANA_DEL_SAT_2237 = {
  titulo: 'Datos para el SAT-2237',
  descripcion: 'Las compras del mes agrupadas como las pide el formulario del IVA.',
  volver: 'Libro de compras',
  exportar: 'Exportar a Excel',
  vistas: 'Vista de los datos',
  porRubros: 'Por rubros',
  comoEnElFormulario: 'Como en el formulario',
  sinConfirmarTitulo: 'Nombres de casillas sin confirmar',
  sinConfirmar:
    'Estos nombres salen de las guías de Declaraguate (versión hasta 2026-08). Desde el 1 de septiembre de 2026 el formulario se presenta en la Agencia Virtual y puede haber cambiado: compare con el suyo antes de declarar.',
  seccion5Ayuda: 'Cada casilla suma uno o varios rubros. No incluye importaciones con DUCA; agréguelas usted.',
  apoyo: 'Son cifras de apoyo para llenar el formulario; revíselas con su contador.',
  seccion6Ayuda: 'Hasta diez proveedores de régimen general, de mayor a menor compra, con la base sin IVA.',
  seccion9Ayuda: 'Cantidad y monto de los documentos del mes, incluidas las notas de crédito y de débito.',
  facturasEspecialesNota: 'Las facturas especiales no van en la sección 6: se declaran en su anexo.',
  llenaLaSat: 'La llena la SAT',
  casilla: 'Casilla',
  rubrosQueSuman: 'Rubros que suman',
  cantidad: 'Cantidad',
  monto: 'Monto',
  rubros: 'Rubros',
  rubrosAyuda: 'Base e IVA por rubro. Las notas de crédito restan.',
  segmento9: 'Segmento 9: operaciones',
  segmento9Ayuda: 'Cantidad de documentos y base por tipo de operación.',
  proveedores: 'Detalle de proveedores',
  proveedoresAyuda: 'Ordenado por crédito fiscal, de mayor a menor. Las notas de crédito restan y las de débito suman.',
  facturasEspeciales: 'Facturas especiales',
  facturasEspecialesAyuda: 'Compras a quienes no emiten factura, ordenadas por crédito fiscal.',
  sinProveedores: 'No hay compras de este tipo en el período.',
  sinFormulario: 'Este período no lleva SAT-2237',
} as const;

export const SECCION_DE_VENTAS = {
  titulo: 'Ventas del período',
  ayuda: 'Las ventas de este mes: lo mismo que se guarda al declarar.',
  cifra: 'Cifra',
  valor: 'Valor',
  remanentesTitulo: 'Retenciones y remanente',
  remanentesAyuda:
    'El remanente de retenciones va aparte del remanente del crédito fiscal, que también pasa de un mes al siguiente.',
  impuestoAPagar: 'Impuesto por pagar',
  /** El pequeño contribuyente no tiene crédito ni débito fiscal, y su impuesto va sobre el total facturado. */
  pequenoContribuyente: {
    remanentesTitulo: 'Constancias de retención y saldo',
    remanentesAyuda: 'Las constancias de retención se restan del impuesto del mes. Lo que sobre pasa al mes siguiente.',
    cifrasQueNoVan: ['debito'],
    etiquetas: {
      ingresos: 'Ingresos brutos del mes (total facturado)',
      ventas_gravadas_bienes: 'Ventas de bienes',
      ventas_gravadas_servicios: 'Ventas de servicios',
      retenciones_de_iva: 'Constancias de retención del mes',
    } as Record<string, string>,
  },
  porConfirmar: {
    titulo: 'Saldos por confirmar',
    ayuda:
      'Sin el saldo con que cerró el mes anterior no se pueden calcular estas cifras. El saldo no se escribe en esta pantalla: se escribe en Períodos, al abrir el mes y pulsar «Declarar» (cuando el mes ya terminó), con el dato del formulario presentado a la SAT.',
    valor: 'Por confirmar',
  },
  retenciones: {
    delPeriodo: 'Retenciones del período',
    anterior: 'Remanente de retenciones anterior',
    impuestoDelMes: 'Impuesto del mes (débito menos crédito fiscal y su remanente)',
    alSiguiente: 'Remanente de retenciones para el mes siguiente',
  },
  credito: {
    anterior: 'Remanente de crédito fiscal anterior',
    alSiguiente: 'Remanente de crédito fiscal para el mes siguiente',
  },
  constancias: {
    delPeriodo: 'Constancias del período',
    anterior: 'Saldo de constancias anterior',
    impuestoDelMes: 'Impuesto del mes (5 % de los ingresos)',
    alSiguiente: 'Saldo de constancias para el mes siguiente',
  },
} as const;
