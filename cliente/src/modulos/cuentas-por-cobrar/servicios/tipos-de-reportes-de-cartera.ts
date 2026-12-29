/** Lo que entregan los reportes de cartera. El dinero viaja como texto en quetzales. */

export type ClaseDeCartera = 'formal' | 'control';

export interface ClienteDeCartera {
  clienteId: string;
  clienteNombre: string;
  nit: string | null;
}

export interface Excluido {
  porCobrar: string;
  aFavor: string;
}

/** Con qué filtros armó el servidor el reporte y las notas que lo acompañan. */
export interface EncabezadoDeCartera {
  filtros: string;
  notas: string[];
}

export interface CobradoDeMas {
  documentos: number;
  monto: string;
}

export interface Antiguedad extends EncabezadoDeCartera {
  corte: string;
  /** Nulo si no se filtró nada que deje fuera. */
  excluido: Excluido | null;
  cobradoDeMas: CobradoDeMas;
  avisoDePrescripcion: string;
  tramos: string[];
  filas: (ClienteDeCartera & {
    clase: ClaseDeCartera;
    porTramo: string[];
    total: string;
    aFavor: string;
    documentosQuePodrianEstarPrescritos: number;
    montoQuePodriaEstarPrescrito: string;
    devueltoDeCheques: string;
  })[];
  totales: {
    porTramo: string[];
    total: string;
    aFavor: string;
    montoQuePodriaEstarPrescrito: string;
    /** De lo por cobrar, lo que se le había devuelto y el cheque rechazado volvió deuda. */
    devueltoDeCheques: string;
  };
}

export interface SaldoDeCliente extends ClienteDeCartera {
  clase: ClaseDeCartera;
  porCobrar: string;
  vencido: string;
  aFavor: string;
  neto: string;
  devueltoDeCheques: string;
  posicion: 'deudor' | 'acreedor';
}

export interface SaldosPorCliente extends EncabezadoDeCartera {
  corte: string;
  excluido: Excluido | null;
  cobradoDeMas: CobradoDeMas;
  filas: SaldoDeCliente[];
  totales: {
    porCobrar: string;
    vencido: string;
    aFavor: string;
    neto: string;
    deudores: string;
    acreedores: string;
    deSaldosIniciales: string;
    devueltoDeCheques: string;
  };
}

export interface DocumentoPorVencer extends ClienteDeCartera {
  id: string;
  clase: ClaseDeCartera;
  numero: string;
  fechaEmision: string;
  vencimiento: string;
  diasParaVencer: number;
  saldo: string;
  contrasenaDelCliente: string | null;
  fechaDeContrasena: string | null;
  fechaProbableDePago: string | null;
}

export interface PorVencer extends EncabezadoDeCartera {
  corte: string;
  hasta: string;
  excluido: Pick<Excluido, 'porCobrar'> | null;
  documentos: DocumentoPorVencer[];
  total: string;
}

export interface SaldosAFavor extends EncabezadoDeCartera {
  corte: string;
  excluido: Pick<Excluido, 'aFavor'> | null;
  cobradoDeMas: CobradoDeMas;
  detalleDeMas: (ClienteDeCartera & {
    tipo: string;
    documento: string;
    monto: string;
    cobrosAnulados: { numero: string; fechaDeBaja: string }[];
  })[];
  filas: (ClienteDeCartera & {
    clase: ClaseDeCartera;
    origen: 'anticipo' | 'pago_de_mas' | 'nota' | 'cobrado_de_mas';
    porRevisar: boolean;
    documento: string;
    fecha: string;
    dias: number;
    monto: string;
  })[];
  totales: { formal: string; control: string; total: string };
}

export type ConceptoDelEstado =
  | 'documento'
  | 'nota'
  | 'sustitucion'
  | 'cobro'
  | 'compensacion'
  | 'apertura'
  | 'rechazo'
  | 'retencion'
  | 'cruce'
  | 'traslado'
  | 'devolucion'
  | 'ajuste'
  | 'castigo'
  | 'recuperacion';

export interface EstadoDeCuenta extends EncabezadoDeCartera {
  cliente: ClienteDeCartera;
  desde: string;
  hasta: string;
  lineas: {
    fecha: string;
    concepto: ConceptoDelEstado;
    documento: string;
    clase: ClaseDeCartera;
    esAnulacion: boolean;
    cargo: string;
    abono: string;
    saldo: string;
  }[];
  saldoAnterior: string;
  cargos: string;
  abonos: string;
  saldoFinal: string;
  /** El saldo de cada clase, con «Todas» y si el cliente tiene movimientos de las dos. */
  saldoPorClase: { formal: string; control: string } | null;
  excluido: string | null;
}

export type * from './tipos-de-cobros-realizados';

export interface Castigos extends EncabezadoDeCartera {
  desde: string;
  hasta: string;
  filas: (ClienteDeCartera & {
    id: string;
    tipo: 'castigo' | 'recuperacion';
    numero: string;
    fecha: string;
    clase: ClaseDeCartera;
    documento: string;
    causa: string;
    regimenIsr: string;
    monto: string;
    motivo: string;
    respaldo: string | null;
    fechaDeAnulacion: string | null;
  })[];
  totales: { castigado: string; recuperado: string };
  excluido: { castigado: string; recuperado: string } | null;
}
