/** El estado de un depósito de efectivo. */
export type EstadoDeDeposito = 'vigente' | 'anulado';

/** Los tramos de antigüedad del efectivo sin depositar. */
export type TramoDeAntiguedad = 'hasta_2_dias' | 'de_3_a_7_dias' | 'de_8_a_30_dias' | 'mas_de_30_dias';

/** Un recibo de efectivo cobrado directo que aún no se deposita; el dinero viaja como texto con dos decimales. */
export interface ReciboPendiente {
  cobroId: string;
  numeroImpreso: string | null;
  fecha: string;
  clienteNombre: string;
  monto: string;
  registradoPor: string | null;
  /** Días enteros sin depositar. */
  dias: number;
  tramo: TramoDeAntiguedad;
}

export interface EfectivoSinDepositar {
  hoy: string;
  recibos: ReciboPendiente[];
  total: string;
  porTramo: Record<TramoDeAntiguedad, { cantidad: number; total: string }>;
  /** Solo en el reporte: lo guardado sin recibo y lo que no ha salido en 30 días. */
  ventasYOtros?: string;
  sinSalirEn30Dias?: string;
  /** Antigüedad estimada de `ventasYOtros` y lo que no tiene (también un monto negativo). */
  ventasYOtrosPorTramo?: Record<TramoDeAntiguedad, string>;
  ventasYOtrosSinTramo?: string;
}

export interface ReciboDeDeposito {
  cobroId: string;
  numeroImpreso: string | null;
  fecha: string;
  clienteNombre: string;
  monto: string;
}

export interface DepositoDeEfectivo {
  /** Al anular o corregir: lo que conviene revisar porque ya se había contado el dinero. */
  avisos?: string[];
  id: string;
  cuentaBancariaId: string;
  cuentaBancariaNombre: string;
  movimientoId: string;
  fecha: string;
  totalDeRecibos: string;
  montoDepositado: string;
  /** Depositado menos cobrado: con signo. */
  diferencia: string;
  motivoDeDiferencia: string | null;
  referencia: string | null;
  /** Lo depositado sin recibo: ventas de contado y otros movimientos. */
  montoSinRecibo: string;
  /** Este y el siguiente solo llegan a quien ve el saldo del dinero guardado. */
  excesoSobreLoGuardado?: string;
  sobreElTopeDeHoy?: string;
  motivoDeExceso: string | null;
  /** Solo en el que corrige a otro. */
  reemplazaAId: string | null;
  motivoDeCorreccion: string | null;
  estado: EstadoDeDeposito;
  registradoPor: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  cobroIds: string[];
}

/** La ficha de un depósito: lo del depósito y los recibos que cubrió (también si se anuló). */
export interface DepositoConRecibos extends DepositoDeEfectivo {
  recibos: ReciboDeDeposito[];
}

export interface PaginaDeDepositos {
  filas: DepositoDeEfectivo[];
  total: number;
}

export interface SolicitudDeDeposito {
  cuentaBancariaId: string;
  fecha?: string;
  cobroIds: string[];
  montoSinRecibo?: string;
  motivoDeExceso?: string;
  montoDepositado: string;
  motivoDeDiferencia?: string;
  referencia?: string;
}

export interface SolicitudDeCorreccionDeDeposito extends SolicitudDeDeposito {
  motivoDeCorreccion: string;
  autorizacionId?: string;
}
