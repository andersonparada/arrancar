/** Las reglas de retención que un cliente le practica a la empresa: las nueve de Libro de compras y la de la tarjeta. */
export const REGLAS_DE_RETENCION = [
  'iva_exportador_agropecuario',
  'iva_exportador',
  'iva_contribuyente_especial',
  'iva_otro_agente',
  'iva_sector_publico',
  'iva_pequeno_contribuyente',
  'isr_opcional_simplificado',
  'iva_factura_especial',
  'isr_factura_especial',
  'iva_tarjeta',
] as const;
export type ReglaDeRetencion = (typeof REGLAS_DE_RETENCION)[number];

export type ImpuestoRetenido = 'iva' | 'isr';

/** De dónde viene la retención. `liquidacion_de_tarjeta` queda reservado para Cuentas por cobrar (CXC-5): el dominio no lo produce. */
export const ORIGENES_DE_RETENCION = [
  'calculada',
  'informada',
  'factura_especial',
  'saldo_inicial',
  'liquidacion_de_tarjeta',
] as const;
export type OrigenDeRetencion = (typeof ORIGENES_DE_RETENCION)[number];

/** Las reglas que el usuario puede informar a mano: ni las de la factura especial ni la de la tarjeta (esa viene de una liquidación). */
export const REGLAS_INFORMABLES = [
  'iva_exportador_agropecuario',
  'iva_exportador',
  'iva_contribuyente_especial',
  'iva_otro_agente',
  'iva_sector_publico',
  'iva_pequeno_contribuyente',
  'isr_opcional_simplificado',
] as const satisfies readonly ReglaDeRetencion[];

export const NOMBRES_DE_REGLAS_DE_RETENCION: Readonly<Record<ReglaDeRetencion, string>> = {
  iva_exportador_agropecuario: 'IVA exportador agropecuario',
  iva_exportador: 'IVA exportador',
  iva_contribuyente_especial: 'IVA contribuyente especial',
  iva_otro_agente: 'IVA otro agente',
  iva_sector_publico: 'IVA sector público',
  iva_pequeno_contribuyente: 'IVA pequeño contribuyente (5 %)',
  isr_opcional_simplificado: 'ISR opcional simplificado',
  iva_factura_especial: 'IVA factura especial',
  isr_factura_especial: 'ISR factura especial',
  iva_tarjeta: 'IVA de la operadora de tarjeta',
};

/** El impuesto sale del nombre de la regla (lo mismo exige un `check` de la tabla). */
export const impuestoDeLaRegla = (regla: ReglaDeRetencion): ImpuestoRetenido =>
  regla.startsWith('isr_') ? 'isr' : 'iva';

/** Las dos que lleva la factura especial recibida: definitivas e informativas, nunca acreditables. */
export const esDeFacturaEspecial = (regla: ReglaDeRetencion): boolean =>
  regla === 'iva_factura_especial' || regla === 'isr_factura_especial';

/**
 * Las de IVA de un agente se aplican en el mes de la **constancia**; la del ISR del opcional simplificado, en el mes de
 * la **factura** (V-2). Las de la factura especial son informativas y siguen a la factura.
 */
export const seAplicaEnElMesDeLaConstancia = (regla: ReglaDeRetencion): boolean =>
  impuestoDeLaRegla(regla) === 'iva' && !esDeFacturaEspecial(regla);

/** Los tipos de documento sobre los que se informa una retención: las facturas y la nota de débito (§7.3). */
export const TIPOS_QUE_ADMITEN_RETENCION_INFORMADA: readonly string[] = [
  'factura',
  'factura_cambiaria',
  'factura_pequeno_contribuyente',
  'factura_pequeno_contribuyente_electronico',
  'factura_contribuyente_agropecuario',
  'factura_primario_pecuario',
  'nota_de_debito',
];
