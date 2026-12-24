import type { ClaseDeCartera, ClienteDeCartera, EncabezadoDeCartera } from './tipos-de-reportes-de-cartera';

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

export interface FilaDeApertura extends ClienteDeCartera {
  id: string;
  fecha: string;
  numero: string;
  documentos: string | null;
  clase: ClaseDeCartera;
  monto: string;
  motivo: string | null;
  registradoPor: string | null;
  estado: 'vigente' | 'anulado' | 'rechazado';
  fechaDeBaja: string | null;
  motivoDeBaja: string | null;
  /** Lo anulado dentro del período sale, pero no suma. */
  suma: boolean;
}

export interface CuentaDeApertura {
  filas: FilaDeApertura[];
  total: string;
  /** Con filtro de clase, lo que quedó en la otra. */
  enOtraClase: string | null;
  notas: string[];
}

export interface CobrosRealizados extends EncabezadoDeCartera {
  desde: string;
  hasta: string;
  clase: 'todas' | ClaseDeCartera;
  cobros: CobroDelPeriodo[];
  anulados: CobroDelPeriodo[];
  /** Lo dado por cobrado sin dinero; nulo si no hubo en el período. */
  apertura: CuentaDeApertura | null;
  excluido: string | null;
  totales: {
    cobrado: string;
    retenido: string;
    aplicadoFormal: string;
    aplicadoControl: string;
    devuelto: string;
    /** De lo cobrado, lo que pagó dinero devuelto de cheques rechazados: no es una venta. */
    devueltoDeCheques: string;
    saldoAFavorFormal: string;
    saldoAFavorControl: string;
    porForma: TotalPorConcepto[];
    porMedio: TotalPorConcepto[];
    porCuentaBancaria: TotalPorConcepto[];
  };
}
