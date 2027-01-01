/** Cómo se leen en el Excel las claves del dinero guardado. */
export const MEDIOS: Record<string, string> = {
  efectivo: 'Efectivo',
  cheque: 'Cheque',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
  nota_de_debito: 'Nota de débito',
};

export const TIPOS_DE_AJUSTE = {
  faltante: 'Faltante',
  sobrante: 'Sobrante',
  saldo_inicial: 'Saldo inicial',
  dinero_del_dueno: 'Dinero del dueño',
};

export const CONCEPTOS_DEL_DINERO: Record<string, string> = {
  recibo: 'Recibo',
  recibo_anulado: 'Recibo anulado o rechazado',
  venta: 'Venta de contado',
  venta_anulada: 'Venta de contado anulada',
  devolucion: 'Devolución',
  devolucion_anulada: 'Devolución anulada',
  deposito: 'Depósito',
  deposito_anulado: 'Depósito anulado',
  salida: 'Salida de dinero',
  salida_anulada: 'Salida anulada',
  entrada: 'Devolución de una compra',
  entrada_anulada: 'Devolución de compra anulada',
  faltante: 'Faltante de un conteo',
  faltante_anulado: 'Faltante anulado',
  sobrante: 'Sobrante de un conteo',
  sobrante_anulado: 'Sobrante anulado',
  saldo_inicial: 'Saldo inicial',
  saldo_inicial_anulado: 'Saldo inicial anulado',
  dinero_del_dueno: 'Dinero del dueño',
  dinero_del_dueno_anulado: 'Dinero del dueño anulado',
};

export const DESTINOS = {
  banco: 'Banco',
  gasto: 'Gasto',
  dueno: 'Dueño',
  planilla: 'Planilla',
  proveedor: 'Proveedor',
  compra: 'Compra',
  otro: 'Otro',
};

export const COMPROBANTES = { recibo: 'Recibo', otro: 'Otro', ninguno: 'Sin comprobante' };

export const ANOTADOS_DESPUES = {
  recibo: 'Cobro',
  venta: 'Venta de contado',
  deposito: 'Depósito atrasado',
  deposito_anulado: 'Depósito anulado',
  deposito_corregido: 'Depósito corregido',
  devolucion: 'Devolución de mercadería',
};

export const TRAMOS: Record<string, string> = {
  hasta_2_dias: 'Hasta 2 días',
  de_3_a_7_dias: 'De 3 a 7 días',
  de_8_a_30_dias: 'De 8 a 30 días',
  mas_de_30_dias: 'Más de 30 días',
};
