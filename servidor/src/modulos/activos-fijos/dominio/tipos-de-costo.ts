/**
 * De dónde viene un costo: una línea del Libro de compras, un soporte escrito a mano, el saldo inicial, una división, la
 * orden de otro módulo (`de_otro_modulo`: el costo acumulado de una plantación de Cultivos) o una salida de Inventarios
 * hacia una obra (`inventario`, INV-AF).
 */
export const ORIGENES_DE_COSTO = [
  'linea_de_compra',
  'manual',
  'saldo_inicial',
  'division',
  'de_otro_modulo',
  'inventario',
] as const;
export type OrigenDeCosto = (typeof ORIGENES_DE_COSTO)[number];

/** Las clases que se eligen a mano (aporte y donación van como «adquisición», con su soporte escrito). */
export const CLASES_DE_COSTO_ELEGIBLES = [
  'adquisicion',
  'importacion',
  'flete',
  'instalacion',
  'construccion',
  'honorarios',
  'desmantelamiento',
  'otro',
] as const;
export type ClaseDeCostoElegible = (typeof CLASES_DE_COSTO_ELEGIBLES)[number];

/** Las notas del libro fijan su clase solas: la nota de crédito resta y la de débito suma. */
export type ClaseDeCosto = ClaseDeCostoElegible | 'nota_de_credito' | 'nota_de_debito' | ClaseDeCostoDeDivision;

/** Lo que una división quita al activo de origen (negativo) y da al nuevo (positivo); lo fija la división sola. */
export const CLASES_DE_COSTO_DE_DIVISION = ['division_cedida', 'division_recibida'] as const;
export type ClaseDeCostoDeDivision = (typeof CLASES_DE_COSTO_DE_DIVISION)[number];

export const ESTADOS_DE_COSTO = ['vigente', 'anulado'] as const;
export type EstadoDeCosto = (typeof ESTADOS_DE_COSTO)[number];

/** Cuántos activos se crean como máximo en una sola operación (tamaño del cuerpo y tiempo de la transacción, R-15). */
export const MAXIMO_DE_UNIDADES = 200;

/** De dónde sale un costo manual (CT-ORI-g): la llave del enlace de `costos_manuales_de_activos` en Contabilidad. */
export const CONTRAPARTIDAS_DE_COSTO_MANUAL = [
  'importacion',
  'planilla_de_obra',
  'compra_sin_factura',
  'aporte',
  'donacion_recibida',
  'desmantelamiento',
  'otra',
] as const;
export type ContrapartidaDeCosto = (typeof CONTRAPARTIDAS_DE_COSTO_MANUAL)[number];

/** Cómo se lee cada procedencia en pantalla. */
export const ETIQUETA_DE_CONTRAPARTIDA: Readonly<Record<ContrapartidaDeCosto, string>> = {
  importacion: 'Importación',
  planilla_de_obra: 'Planilla de obra',
  compra_sin_factura: 'Compra o servicio sin factura',
  aporte: 'Aporte',
  donacion_recibida: 'Donación recibida',
  desmantelamiento: 'Desmantelamiento',
  otra: 'Otra (la revisa el contador)',
};
