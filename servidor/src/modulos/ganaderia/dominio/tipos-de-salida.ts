/** Cómo sale un animal del hato (`diseno-ganaderia.md` §3.9 y §5.17). La permuta no es un tipo: es venta más compra. */
export const TIPOS_DE_BAJA = [
  'venta',
  'muerte',
  'robo',
  'extravio',
  'consumo_interno',
  'donacion',
  'devolucion_al_propietario',
] as const;
export type TipoDeBaja = (typeof TIPOS_DE_BAJA)[number];

export const CAUSAS_DE_BAJA = [
  'enfermedad',
  'accidente',
  'parto',
  'depredador',
  'rayo',
  'intoxicacion',
  'sacrificio_sanitario',
  'eutanasia',
  'desconocida',
  'otra',
] as const;
export type CausaDeBaja = (typeof CAUSAS_DE_BAJA)[number];

export const CLASES_DE_DOCUMENTO = [
  'guia_de_movilizacion',
  'acta_notarial',
  'acta_administrativa',
  'informe_veterinario',
  'certificacion_de_denuncia',
  'orden_o_acta_del_maga',
  'carta_de_venta',
  'certificado',
  'otro',
] as const;
export type ClaseDeDocumento = (typeof CLASES_DE_DOCUMENTO)[number];

export const ESTADOS_DE_REGISTRO = ['vigente', 'anulado'] as const;
export type EstadoDeRegistro = (typeof ESTADOS_DE_REGISTRO)[number];

/** Los módulos de ventas donde puede estar el documento de una venta de ganado. */
export const MODULOS_DE_DOCUMENTO_DE_VENTA = ['libro-de-ventas', 'cuentas-por-cobrar'] as const;
export type ModuloDeDocumentoDeVenta = (typeof MODULOS_DE_DOCUMENTO_DE_VENTA)[number];

/** Los tipos de baja que dependen del retiro de carne (la carne puede llegar a una mesa). */
export const TIPOS_CON_RETIRO_DE_CARNE: readonly TipoDeBaja[] = ['venta', 'consumo_interno', 'donacion'];
