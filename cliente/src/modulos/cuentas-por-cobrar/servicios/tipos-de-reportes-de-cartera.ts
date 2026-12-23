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
  })[];
  totales: { porTramo: string[]; total: string; aFavor: string; montoQuePodriaEstarPrescrito: string };
}

export interface SaldoDeCliente extends ClienteDeCartera {
  clase: ClaseDeCartera;
  porCobrar: string;
  vencido: string;
  aFavor: string;
  neto: string;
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

export interface CobroDelPeriodo extends ClienteDeCartera {
  id: string;
  fecha: string;
  numero: string;
  clase: ClaseDeCartera;
  forma: string;
  medio: string | null;
  cuentaBancaria: string | null;
  monto: string;
  /** La parte del recibo que es de la clase elegida. */
  deLaClase: string;
  retenido: string;
  aplicadoFormal: string;
  aplicadoControl: string;
  devuelto: string;
  fechaDeBaja: string | null;
  estado: 'vigente' | 'anulado' | 'rechazado';
  motivoDeBaja: string | null;
}

export interface TotalPorConcepto {
  concepto: string | null;
  monto: string;
}

export interface CobrosRealizados extends EncabezadoDeCartera {
  desde: string;
  hasta: string;
  clase: 'todas' | ClaseDeCartera;
  cobros: CobroDelPeriodo[];
  anulados: CobroDelPeriodo[];
  excluido: string | null;
  totales: {
    cobrado: string;
    retenido: string;
    aplicadoFormal: string;
    aplicadoControl: string;
    devuelto: string;
    saldoAFavorFormal: string;
    saldoAFavorControl: string;
    porForma: TotalPorConcepto[];
    porMedio: TotalPorConcepto[];
    porCuentaBancaria: TotalPorConcepto[];
  };
}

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
