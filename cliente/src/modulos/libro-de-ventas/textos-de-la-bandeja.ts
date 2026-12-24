import type { EstadoDeDte, MotivoDeBloqueo } from './servicios/dte-emitidos.api';

/** Textos de la pantalla «DTE emitidos (SAT)»: la bandeja de documentos que la SAT dice que la empresa emitió. */
export const VENTANA_DE_DTE_EMITIDOS = {
  titulo: 'DTE emitidos (SAT)',
  descripcion:
    'Los documentos que la SAT dice que la empresa emitió, para registrarlos de una vez. Es opcional: puede seguir registrando sus ventas a mano.',
  registrarAMano: 'Registrar una venta a mano',
} as const;

export interface PestanaDeLaBandeja {
  clave: EstadoDeDte;
  texto: string;
  /** Qué se ve en esta pestaña, para el que llega sin saberlo. */
  explicacion: string;
}

/** Las pestañas por estado de la fila, en el orden en que se trabajan. */
export const PESTANAS_DE_LA_BANDEJA: PestanaDeLaBandeja[] = [
  {
    clave: 'pendiente',
    texto: 'Pendientes',
    explicacion: 'Faltan por registrar. Marque las que quiera, complete lo que falte y regístrelas todas a la vez.',
  },
  { clave: 'registrado', texto: 'Registrados', explicacion: 'Ya están en el libro de ventas.' },
  {
    clave: 'descartado',
    texto: 'Descartados',
    explicacion: 'Los que decidió no registrar. Puede restaurarlos si fue un error.',
  },
  {
    clave: 'bloqueado',
    texto: 'Bloqueados',
    explicacion:
      'No se pueden registrar tal como están: mire el motivo de cada uno. Algunos se liberan solos; también puede descartarlos.',
  },
];

export const VACIO_DE_LA_BANDEJA = {
  titulo: 'Todavía no hay DTE emitidos de la SAT',
  descripcion:
    'Aquí aparecerán los documentos que se carguen desde el archivo de la SAT. Si registra sus ventas a mano, no necesita esta pantalla.',
} as const;

/** Los pendientes vacíos: con DTE ya cargados no se dice que todavía no hay ninguno. */
export const vacioDePendientes = (hayDte: boolean): { titulo: string; descripcion: string } =>
  hayDte ? { titulo: 'No hay DTE pendientes de registrar', descripcion: '' } : VACIO_DE_LA_BANDEJA;

export const VACIO_POR_PESTANA: Record<EstadoDeDte, string> = {
  pendiente: 'No hay DTE pendientes con estos filtros.',
  registrado: 'Todavía no se ha registrado ningún DTE desde esta pantalla.',
  descartado: 'No hay DTE descartados.',
  bloqueado: 'No hay DTE bloqueados.',
};

/** El motivo de un bloqueo, en palabras del usuario. */
export const MOTIVOS_DE_BLOQUEO: Record<MotivoDeBloqueo, string> = {
  registrado_en_otra_empresa: 'Ya está registrado en otra empresa de su cuenta.',
  anterior_a_la_fecha_de_inicio:
    'Es anterior a la fecha de inicio de la empresa: va como saldo inicial, no como venta del libro.',
  factura_especial_de_compra:
    'Es una compra (la empresa fue la compradora de una factura especial): regístrela en Libro de compras.',
};

/** Lo que falta en una fila para poder registrarla. */
export const FALTANTES = {
  concepto: 'el concepto de ingreso',
  cliente: 'el cliente',
  factura: 'la factura que corrige',
} as const;

export const IMPORTAR_DE_LA_SAT = {
  cargarArchivo: 'Cargar el archivo de la SAT',
  ayuda:
    'Cargar el archivo es opcional: sirve para registrar varias ventas de una vez. Puede registrar sus ventas a mano cuando prefiera.',
  titulo: 'Cargar el archivo de la SAT',
  instrucciones:
    'Baje de la Agencia Virtual de la SAT la consulta de «DTE emitidos» del mes y súbala tal como la entrega la SAT (.xls), o en .xlsx o CSV. Cargarla no registra nada: solo llena la lista de pendientes, y puede subir el mismo archivo otra vez.',
  archivo: 'Archivo de la SAT',
  extensionNoAdmitida: 'Elija un archivo .xls, .xlsx o .csv.',
  cargando: 'Cargando y revisando el archivo…',
  cargar: 'Cargar',
  listo: 'Listo',
  cancelar: 'Cancelar',
  rechazadas: 'Filas que no entraron',
  masRechazadas: 'Se muestran las primeras; el lote guardó el resto en su resumen.',
  avisos: 'Avisos',
} as const;

export const TEXTOS_DE_LAS_ACCIONES = {
  completar: 'Completar',
  registrar: 'Registrar',
  descartar: 'Descartar',
  restaurar: 'Restaurar',
  marcarTodas: 'Marcar todas las de esta página',
  marcarElFiltro: (total: number): string => `Marcar los ${total} del filtro`,
  quitarMarcas: 'Quitar marcas',
  verVenta: 'Ver la venta',
} as const;

/** Cómo corregir lo que el servidor rechaza; el servidor ya explica el problema, aquí solo se agrega el camino. */
export const COMO_CORREGIR: Record<string, string> = {
  dte_sin_concepto: 'Use «Completar» para elegir el concepto de ingreso y registre de nuevo.',
  dte_nota_sin_factura:
    'Use «Completar» (con la nota sola marcada) para elegir la factura que corrige y registre de nuevo.',
  cliente_nuevo_sin_confirmar: 'Confirme los datos del cliente nuevo y registre de nuevo.',
  cliente_nuevo_sin_permiso: 'Pida que creen el cliente en Clientes y registre de nuevo.',
  cliente_inactivo: 'Reactive el cliente en Clientes o elija otro en «Completar».',
  concepto_de_ingreso_inactivo: 'Elija otro concepto en «Completar» o reactívelo en Conceptos de ingreso.',
  periodo_declarado:
    'El mes del documento ya está declarado: reábralo o rectifique esa declaración y vuelva a registrar.',
  documento_repetido: 'Ese número ya está registrado: revise el libro de ventas.',
  montos_en_columnas_desconocidas: 'El archivo trae montos que no se reconocen: registre esta venta a mano.',
};
