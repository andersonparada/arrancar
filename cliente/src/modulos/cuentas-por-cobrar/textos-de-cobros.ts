import type {
  EstadoDeCobro,
  FormaDeCobro,
  FormaDeCobroGuardado,
  MedioDeCobro,
  ReglaDeRetencionInformada,
} from './servicios/tipos-de-cobros';

/** Nombres de las pantallas de cobros de Ventas y cobros. */
export const VENTANAS_DE_COBROS = {
  titulo: 'Cobros',
  descripcionDeLaLista: 'El dinero que entregaron los clientes y las facturas que cubrió.',
  nuevo: 'Cobrar',
  descripcionDelNuevo: 'Registre lo que un cliente pagó: elija a quién, qué facturas cubre y cómo lo recibió.',
  ficha: 'Cobro',
  recibo: 'Recibo',
} as const;

export const NOMBRES_DE_FORMA: Record<FormaDeCobroGuardado, string> = {
  deposito: 'Depósito en el banco',
  nota_ligada: 'Depósito que ya está en Bancos',
  solo_retenciones: 'Solo retenciones',
  directo: 'Directo (sin caja ni banco)',
  caja: 'En la caja',
  saldo_inicial: 'Saldo inicial',
  cuenta_de_apertura: 'Cuenta de apertura',
};

export const AYUDA_DE_FORMA: Record<FormaDeCobro, string> = {
  deposito: 'El dinero entró a una cuenta bancaria: se anota el depósito en Bancos.',
  nota_ligada: 'El depósito ya está anotado en Bancos como «Cobros a clientes»: solo se liga.',
  solo_retenciones: 'El cliente no entregó dinero: solo descontó retenciones de lo que debe.',
  directo: 'El dinero no pasó por la caja ni por el banco. Queda en un reporte aparte para que se controle.',
};

export const NOMBRES_DE_MEDIO: Record<MedioDeCobro, string> = {
  efectivo: 'Efectivo',
  cheque: 'Cheque',
  transferencia: 'Transferencia',
  tarjeta: 'Tarjeta',
};

export const NOMBRES_DE_ESTADO: Record<EstadoDeCobro, string> = {
  vigente: 'Vigente',
  anulado: 'Anulado',
  rechazado: 'Rechazado',
};

export const NOMBRES_DE_REGLA: Record<ReglaDeRetencionInformada, string> = {
  iva_exportador_agropecuario: 'IVA de un exportador agropecuario',
  iva_exportador: 'IVA de un exportador',
  iva_contribuyente_especial: 'IVA de un contribuyente especial',
  iva_otro_agente: 'IVA de otro agente de retención',
  iva_sector_publico: 'IVA del sector público',
  iva_pequeno_contribuyente: 'IVA del pequeño contribuyente (5 %)',
  isr_opcional_simplificado: 'ISR del régimen opcional simplificado',
};

export const NOMBRES_DE_TIPO_DE_DOCUMENTO: Record<string, string> = {
  FACT: 'Factura',
  FCAM: 'Factura cambiaria',
  FPEQ: 'Factura de pequeño contribuyente',
  FESP: 'Factura especial',
  NDEB: 'Nota de débito',
  NABN: 'Nota de abono',
  RECI: 'Recibo',
  SALDO_INICIAL: 'Saldo inicial',
  comprobante_interno: 'Comprobante de venta',
};

export const NOMBRES_DE_NATURALEZA = { bien: 'Un bien', servicio: 'Un servicio' } as const;

/** El texto de un tipo de documento; si no se conoce, el código tal cual. */
export const nombreDelTipo = (tipo: string): string => NOMBRES_DE_TIPO_DE_DOCUMENTO[tipo] ?? tipo;
