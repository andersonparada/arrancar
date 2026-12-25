/** Lo que hace falta saber antes de anular una venta (§24.8-M). */
export interface DatosParaAnularVentaDto {
  delPasado: boolean;
  /** Es del pasado y quien pregunta no tiene `ventas.anular-turno-cerrado`. */
  faltaPermiso: boolean;
  /** Hay dinero que devolver desde un turno abierto de la misma caja. */
  necesitaTurno: boolean;
  cajaEncendida: boolean;
  /** El turno de donde sale la devolución; nulo si no hace falta o no hay ninguno abierto. */
  turnoId: string | null;
  /** Quien debe aceptar la salida, si no es quien anula. */
  responsable: { id: string; nombre: string } | null;
  esDirecta: boolean;
  pideReferencia: boolean;
  devuelveCheque: boolean;
  /** Con Bancos, lo sin caja solo vuelve en efectivo, con su cheque o no se cobró. */
  conBancos: boolean;
  /** Sin caja: el efectivo guardado hoy no cubre lo cobrado en efectivo de esta venta. */
  efectivoNoAlcanza: boolean;
  pagos: {
    pagoId: string;
    esCheque: boolean;
    /** El número y el banco del cheque, para reconocerlo. */
    referencia: string | null;
    bancoDelCheque: string | null;
    medioId: string;
    medio: string;
    esEfectivo: boolean;
    monto: string;
    destino: 'deja_de_contar' | 'se_devuelve' | 'se_entrega';
  }[];
}
