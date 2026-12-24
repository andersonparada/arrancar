/** Un saldo inicial que todavía debe, como lo pide la cuenta de apertura. */
export interface CargoParaAperturaDto {
  id: string;
  tipo: string;
  etiqueta: string;
  fecha: string;
  saldo: string;
  clase: 'formal' | 'control';
  /** Con la carga abierta solo se aplica a los que ya los tienen; los demás se corrigen en Saldos iniciales. */
  tieneMovimientos: boolean;
}
