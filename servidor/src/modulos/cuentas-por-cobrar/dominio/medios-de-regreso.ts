/** Con qué se regresó el dinero de una venta sin caja que se anula (CXC-DG-A, apartado 5). Sin dependencias: lo leen las tablas. */
export const MEDIOS_DE_REGRESO = [
  'efectivo',
  'mismo_cheque',
  'transferencia',
  'tarjeta',
  'cheque_de_la_empresa',
  'otro',
  'no_se_cobro',
] as const;
export type MedioDeRegreso = (typeof MEDIOS_DE_REGRESO)[number];
