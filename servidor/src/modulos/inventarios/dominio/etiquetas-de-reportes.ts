import type { OrigenDeAjuste } from './ajuste.js';
import type { ClaseDeDocumento } from './documento.js';

/** Cómo se nombran en los reportes las clases de documento, los destinos y las causas de ajuste. */
export const ETIQUETA_DE_CLASE_DE_DOCUMENTO: Readonly<Record<ClaseDeDocumento, string>> = {
  saldo_inicial: 'Saldo inicial',
  entrada_manual: 'Entrada manual',
  salida_por_consumo: 'Salida por consumo',
  recepcion_de_compra: 'Recepción de compra',
  devolucion_a_proveedor: 'Devolución a proveedor',
  rebaja_de_costo: 'Rebaja de costo',
  costo_adicional: 'Costo adicional',
  salida_de_traslado: 'Salida de traslado',
  entrada_de_traslado: 'Entrada de traslado',
  salida_especial: 'Salida especial',
  ajuste: 'Ajuste',
  salida_por_venta: 'Salida por venta',
  devolucion_de_venta: 'Devolución de venta',
  salida_a_produccion: 'Salida a producción',
  entrada_de_produccion: 'Entrada de producción',
  correccion_de_produccion: 'Corrección de peso de un lote',
  devolucion_de_obra: 'Devolución de obra',
  entrada_por_facturar: 'Me llegó (sin factura)',
  devolucion_por_facturar: 'Devolución sin factura',
};

export const ETIQUETA_DE_DESTINO: Readonly<Record<string, string>> = {
  gasto: 'Gasto',
  consumo_interno: 'Consumo interno',
  obra_de_activo_fijo: 'Obra o uso propio (activo en construcción)',
  mantenimiento_de_activo_fijo: 'Mantenimiento de activo fijo',
  otro_modulo: 'Otro módulo (lo ordena su módulo)',
};

export const ETIQUETA_DE_CAUSA_DE_AJUSTE: Readonly<Record<string, string>> = {
  merma_normal: 'Merma normal',
  perecedero_o_vencimiento: 'Perecedero o vencimiento',
  caso_fortuito: 'Caso fortuito',
  robo_o_hurto: 'Robo o hurto',
  sin_causa_exceptuada: 'Sin causa exceptuada (lleva IVA)',
  sobrante: 'Sobrante',
  error_de_registro: 'Error de registro',
};

export const ETIQUETA_DE_ESTADO_DE_AJUSTE: Readonly<Record<string, string>> = {
  por_aprobar: 'Por aprobar',
  aprobado: 'Aprobado',
  rechazado: 'Rechazado',
  anulado: 'Anulado',
};

/** El nombre legible de una clave; si no se conoce, la misma clave. */
export const etiquetaDe = (etiquetas: Readonly<Record<string, string>>, clave: string): string =>
  etiquetas[clave] ?? clave;

export const ETIQUETA_DE_ORIGEN_DE_AJUSTE: Record<OrigenDeAjuste, string> = {
  manual: 'Manual',
  conteo: 'Inventario físico',
  venta_anulada: 'Por venta anulada',
  produccion: 'Pérdida de producción',
};
