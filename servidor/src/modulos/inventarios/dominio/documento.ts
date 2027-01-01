/**
 * Las clases de documento que ya mueven el kardex. Las demás de `docs/modulos/diseno-inventarios.md` §3.6
 * se agregan con el paso que las trae, junto con el `check` de la base de datos.
 */
export const CLASES_DE_DOCUMENTO = [
  'saldo_inicial',
  'entrada_manual',
  'salida_por_consumo',
  'recepcion_de_compra',
  'devolucion_a_proveedor',
  'rebaja_de_costo',
  'costo_adicional',
  'salida_de_traslado',
  'entrada_de_traslado',
  'salida_especial',
  'ajuste',
  'salida_por_venta',
  'devolucion_de_venta',
  'salida_a_produccion',
  'entrada_de_produccion',
  'devolucion_de_obra',
  'entrada_por_facturar',
  'devolucion_por_facturar',
  'correccion_de_produccion',
] as const;

export type ClaseDeDocumento = (typeof CLASES_DE_DOCUMENTO)[number];

/** Por qué entra mercadería sin pasar por el libro de compras (§6.4). */
export const CAUSAS_DE_ENTRADA = ['produccion_propia', 'donacion_recibida', 'aporte', 'otra'] as const;

export type CausaDeEntrada = (typeof CAUSAS_DE_ENTRADA)[number];

/** Por qué sale mercadería sin venderse ni consumirse (§6.6): hechos generadores del IVA con aviso. */
export const CAUSAS_DE_SALIDA_ESPECIAL = ['retiro_del_dueno', 'donacion', 'muestra'] as const;

export type CausaDeSalidaEspecial = (typeof CAUSAS_DE_SALIDA_ESPECIAL)[number];

/** Lo que un documento guarda en `causa`: la de una entrada manual o la de una salida especial. */
export const CAUSAS_DE_DOCUMENTO = [...CAUSAS_DE_ENTRADA, ...CAUSAS_DE_SALIDA_ESPECIAL] as const;

export type CausaDeDocumento = (typeof CAUSAS_DE_DOCUMENTO)[number];

/** Para qué sale la mercadería (§3.7); los destinos de Activos fijos llegan con su integración y `consumo_interno` solo se ofrece con Libro de compras apagado (VCJ-0b). */
export const DESTINOS_DE_SALIDA = [
  'gasto',
  'obra_de_activo_fijo',
  'mantenimiento_de_activo_fijo',
  'consumo_interno',
] as const;

/**
 * El destino de las salidas que ordena otro módulo (Ganadería, Cultivos…): no se ofrece en la salida manual, solo lo pone
 * la orden `inventarios.registrar_salida_para_otro_modulo`. Su módulo y su referencia son el origen del documento.
 */
export const DESTINO_DE_OTRO_MODULO = 'otro_modulo';

/** Todo lo que una salida por consumo puede guardar en `destino`: lo que se ofrece a mano y el de otro módulo. */
export const DESTINOS_GUARDADOS = [...DESTINOS_DE_SALIDA, DESTINO_DE_OTRO_MODULO] as const;

export type DestinoDeSalida = (typeof DESTINOS_GUARDADOS)[number];

/**
 * Qué es lo que sale a una obra de activo fijo (U-6 del dictamen de Multimoneda): material de la obra (el costo es de
 * clase construcción) o mercadería de la empresa para uso propio (clase adquisición). Solo con `obra_de_activo_fijo`.
 */
export const USOS_DE_LA_OBRA = ['material_de_obra', 'mercaderia_para_uso_propio'] as const;

export type UsoDeLaObra = (typeof USOS_DE_LA_OBRA)[number];

/** La clase de costo que le toca en Activos fijos a cada uso de la obra. */
export const CLASE_DE_COSTO_SEGUN_EL_USO: Record<UsoDeLaObra, 'construccion' | 'adquisicion'> = {
  material_de_obra: 'construccion',
  mercaderia_para_uso_propio: 'adquisicion',
};

export type EstadoDeDocumento = 'vigente' | 'anulado';

/** Dónde va un traslado: `en_transito` salió del origen y no entró a ninguna bodega; `recibido` ya entró al destino. */
export const ESTADOS_DE_TRASLADO = ['en_transito', 'recibido'] as const;

export type EstadoDeTraslado = (typeof ESTADOS_DE_TRASLADO)[number];

/**
 * Lo que cada clase de documento hace con el kardex: entra, sale, solo ajusta el valor (la rebaja, sin cantidad) o es
 * una mitad de un traslado, neutra para el costeo (`traslado`: el signo de la cantidad dice si sale o entra). El
 * ajuste es `mixto`: cada renglón dice si entra (sobrante, error de registro) o sale (faltante).
 */
export const TIPO_DE_MOVIMIENTO_POR_CLASE = {
  saldo_inicial: 'entrada',
  entrada_manual: 'entrada',
  salida_por_consumo: 'salida',
  recepcion_de_compra: 'entrada',
  devolucion_a_proveedor: 'salida',
  rebaja_de_costo: 'valor',
  costo_adicional: 'valor',
  salida_de_traslado: 'traslado',
  entrada_de_traslado: 'traslado',
  salida_especial: 'salida',
  ajuste: 'mixto',
  salida_por_venta: 'salida',
  devolucion_de_venta: 'entrada',
  salida_a_produccion: 'salida',
  entrada_de_produccion: 'entrada',
  devolucion_de_obra: 'entrada',
  entrada_por_facturar: 'entrada',
  devolucion_por_facturar: 'salida',
  correccion_de_produccion: 'mixto',
} as const satisfies Record<ClaseDeDocumento, 'entrada' | 'salida' | 'valor' | 'traslado' | 'mixto'>;

/** Cómo se llama cada clase en los mensajes («Recepción 3»). */
export const NOMBRE_DE_CLASE: Record<ClaseDeDocumento, string> = {
  saldo_inicial: 'Saldo inicial',
  entrada_manual: 'Entrada',
  salida_por_consumo: 'Salida',
  recepcion_de_compra: 'Recepción',
  devolucion_a_proveedor: 'Devolución a proveedor',
  rebaja_de_costo: 'Rebaja de costo',
  costo_adicional: 'Costo adicional',
  salida_de_traslado: 'Traslado',
  entrada_de_traslado: 'Recepción de traslado',
  salida_especial: 'Salida especial',
  ajuste: 'Ajuste',
  salida_por_venta: 'Salida por venta',
  devolucion_de_venta: 'Devolución de venta',
  salida_a_produccion: 'Salida a producción',
  entrada_de_produccion: 'Entrada de producción',
  devolucion_de_obra: 'Devolución de obra',
  entrada_por_facturar: 'Me llegó',
  devolucion_por_facturar: 'Devolución sin factura',
  correccion_de_produccion: 'Corrección de peso',
};

/**
 * Las clases que nacen de otro módulo (Ventas y cobros, Producción y Cultivos): llevan `modulo_de_origen` y `documento_de_origen_id`, y
 * solo se anulan por la orden de ese origen (A-14).
 */
export const CLASES_CON_ORIGEN = [
  'salida_por_venta',
  'devolucion_de_venta',
  'salida_a_produccion',
  'entrada_de_produccion',
  'correccion_de_produccion',
] as const satisfies readonly ClaseDeDocumento[];

/**
 * Las clases que pueden llevar origen sin estar obligadas: el costo adicional y la rebaja de costo cuando los pide el
 * origen, y el ajuste y la salida especial que reemplazan la salida de una venta anulada (VCJ-4j).
 */
export const CLASES_CON_ORIGEN_OPCIONAL = [
  'costo_adicional',
  'rebaja_de_costo',
  'ajuste',
  'salida_especial',
  // «Me llegó» nacido de una orden de compra: se anula desde ella.
  'entrada_por_facturar',
] as const satisfies readonly ClaseDeDocumento[];

/** Las clases que, con origen, reemplazan la salida de una venta anulada: un solo documento vigente por origen. */
export const CLASES_QUE_RECLASIFICAN = ['ajuste', 'salida_especial'] as const satisfies readonly ClaseDeDocumento[];

export const tieneOrigen = (clase: ClaseDeDocumento): boolean =>
  (CLASES_CON_ORIGEN as readonly string[]).includes(clase);

/** La salida por consumo lleva origen solo cuando su destino es otro módulo (INV-GA). */
export const llevaOrigenLaSalida = (destino: DestinoDeSalida | null): boolean => destino === DESTINO_DE_OTRO_MODULO;

/** «Me llegó» y su devolución: mercadería de un proveedor que todavía no tiene documento en el Libro de compras. */
export const CLASES_POR_FACTURAR = [
  'entrada_por_facturar',
  'devolucion_por_facturar',
] as const satisfies readonly ClaseDeDocumento[];

/** Las clases que nacen de una factura o nota del Libro de compras (llevan `documento_de_compra_id`). */
export const CLASES_DEL_LIBRO = ['recepcion_de_compra', 'devolucion_a_proveedor', 'rebaja_de_costo'] as const;

/** Las clases de solo valor no tienen bodega ni mueven existencias. */
export const esDeSoloValor = (clase: ClaseDeDocumento): boolean => TIPO_DE_MOVIMIENTO_POR_CLASE[clase] === 'valor';

/** Las dos mitades de un traslado: movimientos neutros para el costeo. */
export const esDeTraslado = (clase: ClaseDeDocumento): boolean => TIPO_DE_MOVIMIENTO_POR_CLASE[clase] === 'traslado';
