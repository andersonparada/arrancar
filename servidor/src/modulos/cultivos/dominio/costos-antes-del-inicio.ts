/** Los tipos de registro con costo que no pueden quedar antes del inicio de la empresa, en el orden en que se nombran. */
export const TIPOS_DE_COSTO_ANTERIOR = [
  'labor',
  'aplicacion',
  'compra',
  'pago',
  'renta',
  'depreciacion',
  'reparto',
  'cosecha',
  'perdida',
  'division',
  'cierre',
  'inicio_de_produccion',
] as const;

export type TipoDeCostoAnterior = (typeof TIPOS_DE_COSTO_ANTERIOR)[number];
