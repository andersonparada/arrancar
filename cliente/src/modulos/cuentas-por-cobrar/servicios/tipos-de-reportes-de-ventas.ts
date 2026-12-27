import type { ControlDelGuardado } from './tipos-de-control-del-guardado';

export type * from './tipos-de-control-del-guardado';
import type { RevisionDeDirectos } from './tipos-de-revision-de-directos';

/** Lo que entregan los reportes de ventas, caja y auditoría. El dinero viaja como texto en quetzales. */

export type TipoDeDato = 'texto' | 'entero' | 'decimal' | 'fecha' | 'siNo';

export interface ReporteDeVentas {
  titulo: string;
  desde: string | null;
  hasta: string;
  filtros: string;
  /** Quien lo pide no ve todas las cajas: los totales no son de toda la empresa. */
  parcial: boolean;
  notas: string[];
  totales: { clave: string; etiqueta: string; valor: string }[];
  secciones: {
    clave: string;
    titulo: string;
    columnas: { clave: string; titulo: string; tipo: TipoDeDato }[];
    filas: Record<string, string | number | boolean | null>[];
  }[];
}

export interface AnulacionDeCobro {
  fecha: string;
  motivo: string;
  anuladoPor: string | null;
  autorizadoPor: string | null;
  sinOtraPersona: boolean;
}

export interface CobroDirecto {
  numeroImpreso: string | null;
  fecha: string;
  clienteNombre: string;
  medio: string | null;
  monto: string;
  registradoPor: string | null;
  vendedores: string[];
  clases: ('formal' | 'control')[];
  anulacion: AnulacionDeCobro | null;
  rechazo: { fecha: string; motivo: string } | null;
  rechazadoPor: string | null;
  /** Quién autorizó sobre el tope; nulo si no hizo falta. */
  autorizacion: AutorizacionDelDirecto | null;
}

export interface AutorizacionDelDirecto {
  autorizadoPor: string;
  autoaprobada: boolean;
}

export interface DevolucionDelEfectivo {
  fecha: string;
  numero: number;
  anioDeNumero: number;
  clienteNombre: string;
  recibo: string;
  fechaDelRecibo: string;
  medio: string;
  referencia: string | null;
  motivo: string;
  monto: string;
  cobradoPor: string | null;
  recibidoPor: string | null;
  registradoPor: string | null;
  autorizadoPor: string | null;
  clases: ('formal' | 'control')[];
  autoaprobada: boolean;
  /** La hizo el dueño sin otra persona. */
  delDueno: boolean;
  hojaArchivada: boolean;
  autorizador: { usuarioDesde: string; dadoDeAltaPor: string | null; contrasenaPuestaPorOtro: boolean } | null;
  fechaDeAnulacion: string | null;
}

export interface VentaSinCaja {
  fecha: string;
  numero: string;
  cliente: string;
  vendedor: string | null;
  medio: string;
  clase: 'formal' | 'control';
  monto: string;
  fechaDeAnulacion: string | null;
  recibioLaDevolucion: string | null;
  referenciaDeDevolucion: string | null;
  autorizacion: AutorizacionDelDirecto | null;
}

export interface CantidadYTotal {
  cantidad: number;
  total: string;
}

/** El tope vigente del cobro sin caja ni banco y su último cambio (`null` si nunca se cambió). */
export interface TopeDelCobroDirecto {
  monto: string;
  ultimoCambio: {
    fecha: string;
    cambiadoPor: string | null;
    de: string;
    a: string;
    motivo: string | null;
    autorizadoPor: string | null;
    autoaprobado: boolean;
  } | null;
}

export interface CobradoSinCajaNiBanco extends ControlDelGuardado {
  topeDirecto: TopeDelCobroDirecto;
  desde: string;
  hasta: string;
  cobros: CobroDirecto[];
  anuladosDePeriodosAnteriores: CobroDirecto[];
  rechazadosDePeriodosAnteriores: CobroDirecto[];
  totalesPorMedio: Record<string, string>;
  totalesPorClase: Record<'formal' | 'control', { cobros: string; contadoSinCaja: string }>;
  efectivoYChequesDelPeriodo: string;
  devoluciones: DevolucionDelEfectivo[];
  totalDevueltoEnEfectivo: string;
  totalDevueltoPorOtrosMedios: string;
  devueltoSinReciboPorDepositar: string;
  cuadre: {
    saldoAnterior: string;
    cobrado: string;
    anuladoDeRecibosAnteriores: string;
    rechazadoDeRecibosAnteriores: string;
    devueltoEnEfectivo: string;
    devolucionesAnterioresAnuladas: string;
    depositado: string;
    depositosAnterioresAnulados: string;
    diferenciaPorRevisar: string;
    valoresPorDepositar: string;
  };
  valoresPorDepositar: string;
  /** Saldo anterior más lo que entró y salió (con signo) es el saldo final. */
  dineroGuardado: {
    saldoAnterior: SaldosGuardados;
    movimientos: { concepto: string; medio: 'efectivo' | 'cheque'; monto: string }[];
    saldoFinal: SaldosGuardados;
  };
  depositosPorRevisar: DepositoPorRevisar[];
  revision: RevisionDeDirectos;
  contadoSinCaja: {
    ventas: VentaSinCaja[];
    total: string;
    anulado: string;
    devuelto: string;
    neto: string;
    parcial: boolean;
  };
  control: {
    cobrosAutoaprobados: CantidadYTotal;
    devolucionesAutoaprobadas: CantidadYTotal;
    devolucionesAnuladas: CantidadYTotal;
    recibosAnuladosSinOtraPersona: CantidadYTotal;
    faltantesAlDepositar: CantidadYTotal;
    sobrantesAlDepositar: CantidadYTotal;
    devolucionesDelDueno: CantidadYTotal;
    sinHojaDelDueno: CantidadYTotal;
    sinHojaDeLosDemas: CantidadYTotal;
  };
  avisos: string[];
  /** Varios cobros directos del mismo cliente y día que juntos pasan del tope. */
  juntosSobreElTope: {
    clienteNombre: string;
    fecha: string;
    cantidad: number;
    total: string;
    recibos: string;
  }[];
}

export interface SaldosGuardados {
  efectivo: string;
  cheques: string;
}

export interface DepositoPorRevisar {
  fecha: string;
  anotadoEl: string;
  total: string;
  depositado: string;
  exceso: string;
  sobreElTope: string;
  motivoDeExceso: string | null;
  motivoDeCorreccion: string | null;
  fechaAnterior: string | null;
  totalAnterior: string | null;
  depositadoAnterior: string | null;
  registradoPor: string | null;
  anulado: boolean;
}
