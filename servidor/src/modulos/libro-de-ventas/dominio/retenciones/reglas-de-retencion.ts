import type { MesDeAplicacion, ReglasDelMes } from './mes-de-aplicacion.js';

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

/** IVA que no es de factura especial: sin constancia no se resta en ningún mes. */
export const cuentaSoloConConstancia = (regla: ReglaDeRetencion): boolean =>
  impuestoDeLaRegla(regla) === 'iva' && !esDeFacturaEspecial(regla);

/** Las que practica un cliente privado que es agente: su mes lo dice la opción de la empresa. */
export const REGLAS_DE_CLIENTES_PRIVADOS: readonly ReglaDeRetencion[] = [
  'iva_exportador_agropecuario',
  'iva_exportador',
  'iva_contribuyente_especial',
  'iva_otro_agente',
];

/**
 * De dónde sale el mes de una retención (V-2, LV-9): la de ISR y las de factura especial conservan el suyo; sin documento
 * (saldo inicial o tarjeta) y en el 5 % del pequeño, la constancia; el Estado y los privados, lo que escogió la empresa.
 */
export function mesDeLaRegla(
  retencion: { regla: ReglaDeRetencion; documentoId: string | null },
  reglas: ReglasDelMes,
): MesDeAplicacion | 'el_suyo' {
  const { regla, documentoId } = retencion;
  if (!cuentaSoloConConstancia(regla)) return 'el_suyo';
  if (documentoId === null) return 'constancia';
  if (regla === 'iva_sector_publico') return reglas.sectorPublico;
  return REGLAS_DE_CLIENTES_PRIVADOS.includes(regla) ? reglas.privados : 'constancia';
}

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
