/** Nombres de las ventanas y del menú del módulo Ventas y cobros. */

export const NOMBRE_CUENTAS_POR_COBRAR = 'Ventas y cobros';

export const TITULO_SECCION_DE_CREDITO = 'Crédito y cobro';

export const VENTANAS_CUENTAS_POR_COBRAR = {
  documentos: {
    titulo: 'Por cobrar',
    descripcion: 'Lo que los clientes deben: busque, revise vencimientos y anote la contraseña que entrega el cliente.',
    ficha: 'Documento por cobrar',
  },
  estadoDeCuenta: {
    titulo: 'Estado de cuenta',
    descripcion: 'Lo que este cliente debe, lo vencido y las notas que le quedan sin aplicar.',
  },
  // generador: ventanas
} as const;

export const NOMBRES_DE_TIPO: Record<string, string> = {
  factura: 'Factura',
  factura_cambiaria: 'Factura cambiaria',
  factura_pequeno_contribuyente: 'Factura de pequeño contribuyente',
  factura_pequeno_contribuyente_electronico: 'Factura de pequeño contribuyente electrónico',
  factura_contribuyente_agropecuario: 'Factura de contribuyente agropecuario',
  factura_primario_pecuario: 'Factura de primario y pecuario',
  factura_especial_recibida: 'Factura especial',
  nota_de_credito: 'Nota de crédito',
  nota_de_debito: 'Nota de débito',
  nota_de_abono: 'Nota de abono',
  recibo: 'Recibo',
  saldo_inicial: 'Saldo inicial',
};

export const NOMBRES_DE_ORIGEN: Record<string, string> = {
  libro_de_ventas: 'Libro de ventas',
  saldo_inicial: 'Saldo inicial',
  venta_de_control: 'Venta de control',
  sin_auxiliar: 'Sin auxiliar',
};

export const AYUDA_DE_DIAS_DE_CREDITO =
  'Vacío es el plazo por omisión de la empresa; 0 es de contado. Cuenta desde la fecha de emisión.';
export const AYUDA_DEL_LIMITE_DE_CREDITO = 'Vacío es sin límite de crédito.';
