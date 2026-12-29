/** Nombres de las ventanas y del menú del módulo Ventas y cobros. */
import type { Confirmacion, TipoDeMovimiento } from './servicios/tipos-de-caja';

export const NOMBRE_CUENTAS_POR_COBRAR = 'Ventas y cobros';

export const TITULO_SECCION_DE_CREDITO = 'Crédito y cobro';

export const VENTANAS_CUENTAS_POR_COBRAR = {
  funciones: { titulo: 'Funciones de Ventas y cobros' },
  mostrador: {
    titulo: 'Mostrador',
    descripcion: 'Venta de contado con comprobante de control.',
  },
  venta: {
    titulo: 'Venta',
    ficha: 'Comprobante de venta',
    devolver: 'Devolver mercadería',
    devolucion: 'Constancia de devolución',
  },
  ventas: {
    titulo: 'Ventas',
    descripcion: 'Las ventas ya hechas: búsquelas para verlas, reimprimirlas o anularlas.',
  },
  ventaConFactura: {
    titulo: 'Venta con factura',
    descripcion: 'La factura que ya hizo en otro sistema: con ella en la mano, escríbala tal como está.',
  },
  ventasSinFactura: {
    titulo: 'Ventas sin factura',
    descripcion: 'Lo entregado en un mes que terminó sin factura: confirme el ajuste para anotar su IVA.',
  },
  mediosDePago: {
    titulo: 'Medios de pago',
    descripcion: 'Los medios de pago de la empresa.',
    nuevo: 'Nuevo medio de pago',
    editar: 'Editar medio de pago',
  },
  conceptosDeCaja: {
    titulo: 'Conceptos de caja',
    descripcion: 'Los conceptos de caja de la empresa.',
    nuevo: 'Nuevo concepto de caja',
    editar: 'Editar concepto de caja',
  },
  productos: {
    titulo: 'Productos',
    descripcion: 'Los productos de la empresa.',
    nuevo: 'Nuevo producto',
    editar: 'Editar producto',
  },
  formas: {
    titulo: 'Formas de venta',
    descripcion: 'Cómo se documenta lo que se vende: comprobante, papel, numeración, cajas y usuarios.',
    nuevo: 'Nueva forma de venta',
    editar: 'Editar forma de venta',
  },
  numeraciones: {
    titulo: 'Numeraciones de control',
    descripcion: 'Los números de los comprobantes y recibos internos, sin saltos.',
    nuevo: 'Nueva numeración',
    editar: 'Editar numeración',
  },
  controles: {
    titulo: 'Controles de ventas y caja',
    descripcion: 'Los topes y las reglas que cuidan el dinero y las existencias.',
  },
  caja: {
    titulo: 'Caja',
    descripcion: 'El turno de la caja: lo que se espera, los movimientos, el arqueo y el cierre.',
  },
  cajas: {
    titulo: 'Cajas',
    descripcion: 'Las cajas donde se cobra. Cada cajero ve solo las que se le asignaron.',
    nuevo: 'Nueva caja',
    editar: 'Editar caja',
  },
  turnos: {
    titulo: 'Turnos de caja',
    descripcion: 'Cada turno es el periodo en que una persona responde por el dinero de una caja.',
    abrir: 'Abrir turno',
  },
  documentos: {
    titulo: 'Por cobrar',
    descripcion: 'Lo que los clientes deben: busque, revise vencimientos y anote la contraseña que entrega el cliente.',
    ficha: 'Documento por cobrar',
  },
  estadoDeCuenta: {
    titulo: 'Estado de cuenta',
    descripcion: 'Lo que este cliente debe, lo vencido y las notas que le quedan sin aplicar.',
  },
  menus: {
    titulo: 'Menú del día',
    descripcion: 'Lo que se ofrece cada día, con su precio y su cupo.',
    nuevo: 'Nuevo menú',
  },
  porDescargar: {
    titulo: 'Por descargar',
    descripcion: 'Lo vendido sin existencia: descárguelo cuando ya esté en el inventario.',
  },
  // generador: ventanas
} as const;

export const ETIQUETA_DEL_MOVIMIENTO: Record<TipoDeMovimiento, string> = {
  ingreso: 'Ingreso',
  gasto: 'Gasto',
  compra_de_inventario: 'Compra de inventario',
  retiro: 'Retiro',
  deposito: 'Depósito al banco',
  traslado: 'Traslado a otra caja',
  abono_de_cartera: 'Abono de cliente',
  devolucion: 'Devolución',
};

export const ETIQUETA_DE_CONFIRMACION: Record<Confirmacion, string> = {
  no_aplica: '',
  en_transito: 'En tránsito',
  confirmado: 'Confirmado',
  rechazado: 'Rechazado',
};

export const ETIQUETA_DE_ORIGEN: Record<string, string> = {
  pago_de_venta: 'Cobros de ventas',
  ...ETIQUETA_DEL_MOVIMIENTO,
};

export const MAXIMO_DEL_MOTIVO = 300;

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
  otro_cargo: 'Otro cargo (sin factura)',
  recibo: 'Recibo',
  saldo_inicial: 'Saldo inicial',
  comprobante_interno: 'Comprobante de venta',
  devolucion_por_cobrar: 'Dinero devuelto',
  devolucion_por_cobrar_de_control: 'Dinero devuelto',
};

/** El nombre de un tipo de documento; uno que no se conozca es «Documento», nunca su código. */
export const nombreDelTipo = (tipo: string): string => NOMBRES_DE_TIPO[tipo] ?? 'Documento';

/** En el recibo y en lo que se imprime o se envía al cliente, «(sin factura)» no va: puede ser falso y no hace falta. */
export const nombreEnElPapel = (tipo: string): string => (tipo === 'otro_cargo' ? 'Otro cargo' : nombreDelTipo(tipo));

export const NOMBRES_DE_ORIGEN: Record<string, string> = {
  libro_de_ventas: 'Libro de ventas',
  saldo_inicial: 'Saldo inicial',
  venta_de_control: 'Venta de control',
  sin_auxiliar: 'Sin auxiliar',
  cheque_rechazado: 'Cheque rechazado',
};

/** «A-123» o «12/2026»; lo devuelto de un cheque rechazado cita además su recibo: «12/2026 (recibo CV-88)». */
export function numeroDeDocumento(documento: {
  serie: string | null;
  numero: string;
  reciboDeOrigen?: string | null;
}): string {
  const { serie, numero, reciboDeOrigen } = documento;
  const base = serie ? `${serie}-${numero}` : numero;
  return reciboDeOrigen ? `${base} (recibo ${reciboDeOrigen})` : base;
}

export const AYUDA_DE_DIAS_DE_CREDITO =
  'Vacío es el plazo por omisión de la empresa; 0 es de contado. Cuenta desde la fecha de emisión.';
export const AYUDA_DEL_LIMITE_DE_CREDITO = 'Vacío es sin límite de crédito.';
