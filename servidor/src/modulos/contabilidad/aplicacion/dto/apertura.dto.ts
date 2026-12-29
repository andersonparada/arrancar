/** Una línea de la apertura de un módulo, como la ve el usuario antes de confirmar; el dinero viaja como texto. */
export interface LineaDeVistaPreviaDto {
  rol: string;
  llave: string | null;
  etiqueta: string;
  debe: string;
  haber: string;
}

/** Lo de la carga inicial y lo de después de una cuenta; texto con signo (positivo = deudor). */
export interface CuentaDelDesgloseDto {
  rol: string;
  llave: string | null;
  etiqueta: string;
  cargaInicial: string;
  movimientosPosteriores: string;
  total: string;
}

/** Lo que armaría un módulo con sus saldos al corte. */
export interface AperturaDeModuloDto {
  modulo: string;
  nombreDelModulo: string;
  /** Positivo = deudor. */
  saldoNeto: string;
  lineas: LineaDeVistaPreviaDto[];
  pendientes: string[];
  /** `null` si el módulo no separa su carga inicial o no hubo movimientos posteriores. */
  desglose: CuentaDelDesgloseDto[] | null;
}

/** Las aperturas por módulo que se armarían con una fecha de inicio y lo que quedaría en la puente. */
export interface VistaPreviaDeAperturasDto {
  fechaDeInicio: string;
  /** El día anterior: la fecha a la que se piden los saldos. */
  fechaDeCorte: string;
  /** Lo que conviene revisar de las ventas y gastos de la apertura; `null` si no hay nada que avisar. */
  avisoDeResultados: string | null;
  modulos: AperturaDeModuloDto[];
  puente: {
    deLosModulos: string;
    /** Lo contado el primer día, que ya está asentado contra la puente. */
    efectivoContado: string;
    delContador: string;
    /** Cero = la apertura cuadra con los auxiliares. */
    diferencia: string;
    hayPartidaDelContador: boolean;
  };
  /** Los roles con saldos que aún no tienen cuenta enlazada (la puente incluida). */
  sinEnlace: string[];
  /** Lo que se marcó como resuelto a mano y la apertura nueva puede repetir; con casos, armar pide motivo. */
  resueltasAMano: { casos: string[]; aviso: string | null };
}

/** Una fila del Excel de la partida de apertura: la cuenta y el tercero ya salen resueltos de sus columnas. */
export interface SolicitudDeLineaDeAperturaDeExcel {
  cuentaId: string;
  debe: string | null;
  haber: string | null;
  terceroId: string | null;
  descripcion: string | null;
}
