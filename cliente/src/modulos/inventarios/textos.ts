/** Nombres de las ventanas y del menú del módulo Inventarios. */

export const NOMBRE_INVENTARIOS = 'Inventarios';

export const VENTANAS_INVENTARIOS = {
  unidades: {
    titulo: 'Unidades de medida',
    descripcion: 'Las unidades de medida de la empresa.',
    nuevo: 'Nueva unidad de medida',
    editar: 'Editar unidad de medida',
  },
  categorias: {
    titulo: 'Categorías',
    descripcion: 'Las categorías de la empresa.',
    nuevo: 'Nueva categoría',
    editar: 'Editar categoría',
  },
  articulos: {
    titulo: 'Artículos',
    descripcion: 'Los artículos de la empresa.',
    nuevo: 'Nuevo artículo',
    editar: 'Editar artículo',
  },
  bodegas: {
    titulo: 'Bodegas',
    descripcion: 'Las bodegas de la empresa.',
    nuevo: 'Nueva bodega',
    editar: 'Editar bodega',
  },
  existencias: {
    titulo: 'Existencias',
    descripcion: 'Lo que hay de cada artículo, por bodega.',
  },
  movimientos: {
    titulo: 'Movimientos',
    descripcion: 'Entradas, salidas, recepciones y devoluciones del inventario.',
  },
  entrada: {
    titulo: 'Nueva entrada',
    descripcion: 'Mercadería que entra sin pasar por una compra: producción propia, donación o aporte.',
  },
  salida: {
    titulo: 'Nueva salida',
    descripcion: 'Mercadería que sale de una bodega para consumirse: como gasto o como consumo interno.',
  },
  traslados: {
    titulo: 'Traslados',
    descripcion: 'Mercadería que pasa de una bodega a otra de la empresa, con su boleta.',
  },
  traslado: {
    titulo: 'Nuevo traslado',
    descripcion: 'Mercadería que pasa de una bodega a otra. No cambia el costo ni el valor del inventario.',
  },
  salidaEspecial: {
    titulo: 'Nueva salida especial',
    descripcion: 'Mercadería que sale sin consumirse ni venderse: retiro del dueño, donación o muestra.',
  },
  ajustes: {
    titulo: 'Ajustes',
    descripcion: 'Faltantes, sobrantes y correcciones de salidas registradas de más, con su aprobación y su soporte.',
  },
  ajusteNuevo: {
    titulo: 'Nuevo ajuste',
    descripcion:
      'Registre lo que falta o sobra en una bodega y por qué. Hasta que se apruebe, el inventario no cambia.',
  },
  costoAdicional: {
    titulo: 'Nuevo costo adicional',
    descripcion:
      'Un flete, un arancel u otro gasto de traer la mercadería que llega después de recibirla: se reparte entre las entradas que elija.',
  },
  politicaDeCosteo: {
    titulo: 'Política de costeo',
    descripcion: 'Cómo se calcula el costo de lo que sale del inventario.',
  },
  porRecibir: {
    titulo: 'Por recibir',
    descripcion: 'Compras del Libro de compras que todavía no han entrado a una bodega.',
  },
  meLlego: {
    titulo: 'Me llegó',
    descripcion: 'Anote lo que llegó sin factura: quién, qué, cuánto y la foto del vale.',
    lista: 'Llegó sin factura',
    descripcionDeLaLista: 'Lo que ya está en la finca o negocio y todavía espera su factura.',
  },
  ligar: { titulo: '¿De qué entrada es?' },
  saldosIniciales: {
    titulo: 'Saldos iniciales de inventario',
    descripcion: 'Lo que la empresa ya tenía en sus bodegas el día anterior a su fecha de inicio.',
  },

  cierres: {
    titulo: 'Cierre de inventario',
    descripcion: 'Revise y cierre cada mes para guardar las existencias valuadas; solo se reabre el último.',
  },

  conteos: {
    titulo: 'Inventario físico',
    descripcion: 'Contar lo que hay en una bodega y compararlo con lo que dice el sistema.',
  },

  deterioros: {
    titulo: 'Deterioro',
    descripcion: 'Estimación al cierre de lo que los artículos valen menos de lo que costaron, y su reversión.',
  },

  mermas: {
    titulo: 'Merma normal',
    descripcion: 'Cuánto de lo que falta al contar es merma normal, según el dictamen de un experto.',
  },

  autorizacionesDelLibro: {
    titulo: 'Autorizaciones del libro',
    descripcion: 'Las autorizaciones del libro de la empresa.',
    nuevo: 'Nueva autorización del libro',
    editar: 'Editar autorización del libro',
  },
  // generador: ventanas
} as const;

/** La ayuda fija del artículo de tipo «repuestos» (AFI-9, NIIF 17.5): lo que se usa más de un año no es inventario. */
export const AYUDA_DE_REPUESTOS =
  'Aquí van los repuestos menores, filtros y lubricantes. Un equipo de reserva o un repuesto importante que se usa más de un año no es inventario: es un bien de la empresa (NIIF 17.5).';

/** Lo que se dice en la salida a obra o uso propio: el costo pasa al activo en construcción. */
export const TEXTO_DE_OBRA_O_USO_PROPIO =
  'Materiales de una obra o mercadería que la empresa toma para su uso: lo que sale pasa a ser costo del activo en construcción, que luego queda disponible para uso.';

/** U-6: lo que sale a una obra se capitaliza; para uso personal el hecho es otro y genera IVA (texto fijo, lo dictó el contador). */
export const TEXTO_DE_USO_PERSONAL =
  'Si el bien es para uso personal del dueño, socios o empleados, no use esta salida: es un retiro y genera IVA (Ley del IVA art. 3 num. 6).';

/** U-6: las dos cosas que pueden salir a una obra de activo fijo; de la elección depende la clase del costo. */
export const OPCIONES_DE_USO_DE_LA_OBRA = [
  { valor: 'material_de_obra', texto: 'Material de obra (costo de construcción)' },
  { valor: 'mercaderia_para_uso_propio', texto: 'Mercadería de la empresa para uso propio (costo de adquisición)' },
] as const;

/** Lo que se dice en la salida a mantenimiento: es gasto ligado al activo, sin sumar a su costo. */
export const TEXTO_DE_MANTENIMIENTO =
  'Repuestos menores y lubricantes de una máquina: es gasto con su concepto, ligado al activo para su historial. No suma a su costo.';

/** Lo que se dice en la salida sin conceptos de gasto: el destino es consumo interno. */
export const TEXTO_DE_CONSUMO_INTERNO =
  'Destino: consumo interno. Sale de la bodega con su costo y no lleva concepto de gasto.';
