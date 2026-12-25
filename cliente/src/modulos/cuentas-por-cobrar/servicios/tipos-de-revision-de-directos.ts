/** Lo que el dueño revisa aparte en «Cobrado sin caja ni banco». El dinero viaja como texto en quetzales. */

export interface VentaSinCajaAnulada {
  fechaDeAnulacion: string;
  fechaDeVenta: string;
  numero: string;
  cliente: string;
  medio: string;
  monto: string;
  devueltoCon:
    'efectivo' | 'mismo_cheque' | 'transferencia' | 'tarjeta' | 'cheque_de_la_empresa' | 'otro' | 'no_se_cobro';
  vendio: string | null;
  anulo: string | null;
  autorizo: string | null;
  autoaprobada: boolean;
}

export interface NoSeCobroPorPersona {
  persona: string | null;
  papel: 'vendio' | 'autorizo' | 'autoaprobo';
  cantidad: number;
  total: string;
}

export interface RegistroTardio {
  fecha: string;
  registradoEl: string;
  tipo:
    | 'recibo'
    | 'recibo_anulado'
    | 'venta'
    | 'devolucion'
    | 'deposito'
    | 'deposito_anulado'
    | 'salida'
    | 'salida_anulada'
    | 'faltante'
    | 'faltante_anulado'
    | 'sobrante'
    | 'sobrante_anulado'
    | 'saldo_inicial'
    | 'saldo_inicial_anulado'
    | 'dinero_del_dueno'
    | 'dinero_del_dueno_anulado';
  documento: string | null;
  monto: string;
  persona: string | null;
}

export interface RevisionDeDirectos {
  ventasAnuladas: VentaSinCajaAnulada[];
  noSeCobro: NoSeCobroPorPersona[];
  registradoDespuesDelCorte: RegistroTardio[];
  faltantesPorPersona: { persona: string | null; cantidad: number; total: string }[];
  salidaAlDepositar: { salio: string; depositado: string; faltante: string; sobrante: string };
}
