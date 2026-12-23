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

export interface Antiguedad {
  corte: string;
  excluido: Excluido;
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

export interface SaldosPorCliente {
  corte: string;
  excluido: Excluido;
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

export interface PorVencer {
  corte: string;
  hasta: string;
  excluido: Excluido;
  documentos: DocumentoPorVencer[];
  total: string;
}

export interface SaldosAFavor {
  corte: string;
  excluido: Excluido;
  filas: (ClienteDeCartera & {
    clase: ClaseDeCartera;
    origen: 'anticipo' | 'pago_de_mas' | 'nota';
    documento: string;
    fecha: string;
    dias: number;
    monto: string;
  })[];
  totales: { formal: string; control: string; total: string };
}

export type ConceptoDelEstado =
  'documento' | 'nota' | 'sustitucion' | 'cobro' | 'retencion' | 'devolucion' | 'ajuste' | 'castigo' | 'recuperacion';

export interface EstadoDeCuenta {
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
  excluido: string;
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

export interface CobrosRealizados {
  desde: string;
  hasta: string;
  cobros: CobroDelPeriodo[];
  anulados: CobroDelPeriodo[];
  excluido: string;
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

export interface Castigos {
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
  excluido: { castigado: string; recuperado: string };
}
