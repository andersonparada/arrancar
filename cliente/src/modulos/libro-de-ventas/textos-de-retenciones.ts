import type { EstadoVisibleDeRetencion, ImpuestoRetenido, ReglaInformable } from './servicios/retenciones.api';

/** Textos de las pantallas de retenciones recibidas y constancias. */

export const VENTANA_DE_RETENCIONES = {
  titulo: 'Retenciones recibidas',
  descripcion:
    'Lo que sus clientes le retienen al pagarle. Cuando le entreguen la constancia, anótela para que la retención cuente en su declaración.',
  informar: 'Informar retención',
  vacio: 'Todavía no hay retenciones',
  vacioConFiltros: 'No hay retenciones con estos filtros',
  vacioAyuda:
    'Las retenciones esperadas aparecen solas al registrar una venta a un cliente que retiene. Si un cliente retuvo sin estar marcado como agente, infórmela.',
  vacioConFiltrosAyuda:
    'Pruebe con otro período o quite los filtros. Las anuladas se ven escogiendo «Anuladas» en Estado.',
  mostrarMas: 'Mostrar más',
  sinCliente: 'Cliente que ya no se encuentra',
  verDocumento: 'Ver documento',
  saldoInicial: 'Saldo inicial',
} as const;

export const PESTANAS_DE_RETENCIONES = { retenciones: 'Retenciones', constancias: 'Constancias' } as const;

export const ESTADOS_DE_RETENCION: Record<EstadoVisibleDeRetencion, { texto: string; ayuda: string }> = {
  esperada: { texto: 'Esperada', ayuda: 'La calculó el sistema. Falta la constancia del cliente.' },
  informada: { texto: 'Informada', ayuda: 'La anotó usted. Falta la constancia del cliente.' },
  con_constancia: { texto: 'Con constancia', ayuda: 'Ya tiene su constancia.' },
  descontada: {
    texto: 'Descontada sin constancia',
    ayuda: 'El cliente la descontó de un pago. Pídale la constancia por ese monto.',
  },
  anulada: { texto: 'Anulada', ayuda: 'Ya no cuenta.' },
};

export const IMPUESTOS: Record<ImpuestoRetenido, string> = { iva: 'IVA', isr: 'ISR' };

export const NOMBRES_DE_REGLAS_INFORMABLES: Record<ReglaInformable, string> = {
  iva_exportador_agropecuario: 'IVA de un exportador agropecuario',
  iva_exportador: 'IVA de un exportador',
  iva_contribuyente_especial: 'IVA de un contribuyente especial',
  iva_otro_agente: 'IVA de otro agente de retención',
  iva_sector_publico: 'IVA del sector público',
  iva_pequeno_contribuyente: 'IVA del pequeño contribuyente (5 %)',
  isr_opcional_simplificado: 'ISR del régimen opcional simplificado',
};

export const OPCIONES_DE_CONSTANCIA = [
  { valor: '', texto: 'Con o sin constancia' },
  { valor: 'sin', texto: 'Sin constancia' },
  { valor: 'con', texto: 'Con constancia' },
] as const;

export const OPCIONES_DE_ESTADO_DE_RETENCION = [
  { valor: 'vigente', texto: 'Vigentes' },
  { valor: 'anulada', texto: 'Anuladas' },
  { valor: 'todos', texto: 'Todas' },
] as const;

export const SELECCION_DE_RETENCIONES = {
  sinMarcar: 'Marque las retenciones que ampara una misma constancia: del mismo cliente y del mismo impuesto.',
  otroClienteOImpuesto: 'Una constancia ampara retenciones de un solo cliente y un solo impuesto.',
  registrar: 'Registrar constancia',
  quitarMarcas: 'Quitar marcas',
  marcarDelCliente: 'Marcar las del cliente',
} as const;

export const ACCIONES_DE_RETENCION = {
  ajustar: 'Ajustar monto',
  periodo: 'Cambiar período',
  anular: 'Anular',
} as const;

export const VENTANA_DE_AJUSTE = {
  titulo: 'Ajustar el monto de la retención',
  ayuda: 'Use el monto que realmente retuvo el cliente. Queda guardado quién lo cambió y por qué.',
  monto: 'Monto retenido',
  boton: 'Guardar ajuste',
  exito: 'Monto ajustado.',
} as const;

export const VENTANA_DE_PERIODO = {
  titulo: 'Cambiar el período de la retención',
  ayuda:
    'Es el mes en que la retención cuenta en su declaración. No puede ser anterior al de la factura. Si el mes de donde sale o el mes al que va ya está declarado, tendrá que rectificarlo en la SAT; si su empresa bloquea los meses declarados, primero hay que reabrirlo. Consúltelo con su contador.',
  sinFechaDeConstancia: 'No se pudo leer la fecha de la constancia.',
  isrEnOtroMes: (mes: string) =>
    `${mes.charAt(0).toUpperCase()}${mes.slice(1)} no es el mes de la factura, que es donde se descuenta el ISR retenido. Confírmelo con su contador.`,
  periodo: 'Nuevo período',
  boton: 'Cambiar período',
  exito: 'Período cambiado.',
} as const;

export const VENTANA_DE_ANULACION_DE_RETENCION = {
  titulo: 'Anular la retención',
  ayuda:
    'Anule una retención que se anotó por error. Si ya tiene constancia, anule primero la constancia. No se puede deshacer.',
  boton: 'Anular retención',
  exito: 'Retención anulada.',
} as const;

export const VENTANA_DE_INFORME = {
  titulo: 'Informar una retención',
  ayuda:
    'Úsela cuando un cliente le retuvo y el sistema no lo esperaba (por ejemplo, no está marcado como agente de retención).',
  ayudaDeTarjeta:
    'Si la operadora de tarjeta le retuvo IVA, todavía no se anota aquí. Guarde su constancia mensual y réstela en su declaración con su contador.',
  deUnDocumento: 'De una venta registrada',
  deUnSaldoInicial: 'De un saldo inicial (venta de antes del sistema)',
  cliente: 'Cliente que retuvo',
  documento: 'Documento',
  buscarDocumento: 'Buscar el documento',
  buscarAyuda: 'Serie o número',
  sinDocumentos: 'Este cliente no tiene facturas ni notas de débito vigentes. Puede informarla como saldo inicial.',
  sinCoincidencias: 'Ningún documento vigente de este cliente coincide con esa serie o número.',
  errorAlBuscar: 'No se pudieron leer los documentos. Revise su conexión y vuelva a escribir la búsqueda.',
  referencia: 'Serie y número de la factura',
  referenciaAyuda: 'Como aparecen en el papel de la venta anterior.',
  fecha: 'Fecha de la factura',
  regla: 'Qué retuvo',
  base: 'Base de la retención',
  baseAyuda: 'El valor sobre el que retuvo, tal como lo dice la constancia o el papel del cliente.',
  monto: 'Monto retenido',
  porcentaje: 'Porcentaje (opcional)',
  motivo: 'Nota (opcional)',
  boton: 'Guardar retención',
  exito: 'Retención guardada.',
  conIndebida:
    'Esta retención no corresponde al régimen de su empresa en ese mes. Se guardó marcada para que la revise con su contador.',
} as const;

export const VENTANA_DE_CONSTANCIA = {
  titulo: 'Registrar constancia',
  ayuda:
    'Anote los datos del papel que le dio el cliente. El total debe ser igual a la suma de las retenciones marcadas.',
  numero: 'Número de la constancia',
  fecha: 'Fecha de la constancia',
  total: 'Total de la constancia',
  totalAyuda: 'Ya viene con la suma de las retenciones. Cámbielo solo si el papel dice otra cosa.',
  archivo: 'Foto o PDF de la constancia (opcional)',
  archivoAyuda: 'Puede adjuntarlo después desde Constancias. Un PDF o una foto.',
  periodoAplicaIsr: 'Contará en la declaración del mes de cada factura.',
  boton: 'Guardar constancia',
  exito: 'Constancia guardada.',
  archivoNoSubio: 'La constancia se guardó, pero no se pudo subir el archivo. Súbalo desde Constancias.',
} as const;

export const VENTANA_DE_CONSTANCIAS = {
  titulo: 'Constancias recibidas',
  descripcion: 'Los papeles con que sus clientes amparan lo que le retuvieron.',
  vacio: 'Todavía no hay constancias',
  vacioConFiltros: 'No hay constancias con estos filtros',
  vacioAyuda:
    'Se registran desde Retenciones: marque las retenciones que cubre el papel y pulse «Registrar constancia».',
  vacioConFiltrosAyuda: 'Pruebe con otro cliente o quite los filtros. Las anuladas se ven escogiendo «Anuladas».',
  irARetenciones: 'Ir a Retenciones',
  detalle: 'Constancia',
  retenciones: 'Retenciones que ampara',
  sinArchivo: 'Sin archivo adjunto',
  conArchivo: 'Con archivo',
  verArchivo: 'Ver archivo',
  subirArchivo: 'Subir archivo',
  reemplazarArchivo: 'Reemplazar archivo',
  archivoAyuda: 'PDF o foto. Si sube otro, reemplaza al anterior.',
  anular: 'Anular constancia',
  esElDocumento: 'Es la propia factura especial: se anula anulando el documento.',
  anuladaEl: 'Anulada',
  exitoDeArchivo: 'Archivo guardado.',
} as const;

export const VENTANA_DE_ANULACION_DE_CONSTANCIA = {
  titulo: 'Anular la constancia',
  ayuda:
    'Úsela si la constancia se anotó con un error. Las retenciones que ampara quedan otra vez sin constancia, y deja de contar en la declaración.',
  ayudaIsr:
    'Úsela si la constancia se anotó con un error. Las retenciones que ampara quedan otra vez sin constancia, pero siguen contando en el ISR: solo falta el respaldo. Registre la constancia correcta cuando la tenga.',
  boton: 'Anular constancia',
  exito: 'Constancia anulada.',
} as const;

export const FILTROS_DE_RETENCIONES = {
  periodo: 'Período en que cuenta',
  cliente: 'Cliente',
  constancia: 'Constancia',
  estado: 'Estado',
  impuesto: 'Impuesto',
} as const;

export const OPCIONES_DE_IMPUESTO = [
  { valor: '', texto: 'IVA e ISR' },
  { valor: 'iva', texto: 'Solo IVA' },
  { valor: 'isr', texto: 'Solo ISR' },
] as const;
