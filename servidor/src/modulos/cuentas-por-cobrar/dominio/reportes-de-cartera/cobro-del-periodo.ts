import type { ClaseDeCartera, ClienteDeCartera, FiltroDeClase } from './cartera-al-corte.js';

/**
 * Un recibo con fecha en el período, o anulado o rechazado dentro de él. Lo aplicado se mide al último día del período
 * o, si se dio de baja en él, al día anterior a la baja. Dinero en centavos.
 */
export interface CobroDelPeriodo extends ClienteDeCartera {
  id: string;
  fecha: string;
  numero: string;
  clase: ClaseDeCartera;
  forma: string;
  medio: string | null;
  cuentaBancariaId: string | null;
  cuentaBancaria: string | null;
  montoCentavos: number;
  retenidoCentavos: number;
  /** Lo aplicado a cargos de cada clase (§24.8-I: cuenta la clase del cargo). */
  aplicadoFormalCentavos: number;
  aplicadoControlCentavos: number;
  devueltoCentavos: number;
  /** De lo aplicado, lo que fue a «Devuelto de cheques rechazados» en cada clase: no es una venta. */
  devueltoDeChequesFormalCentavos: number;
  devueltoDeChequesControlCentavos: number;
  /** La fecha de la anulación o del rechazo. */
  fechaDeBaja: string | null;
  estado: 'vigente' | 'anulado' | 'rechazado';
  motivoDeBaja: string | null;
  /** El motivo, los documentos y quién la registró: solo de lo aplicado a la cuenta de apertura. */
  motivo: string | null;
  documentos: string | null;
  registradoPor: string | null;
}

/** El recibo cuenta en lo cobrado: es del período y al día final seguía vigente. */
export const cuentaEnElPeriodo = (cobro: CobroDelPeriodo, { desde, hasta }: { desde: string; hasta: string }) =>
  cobro.fecha >= desde && cobro.fecha <= hasta && (cobro.fechaDeBaja === null || cobro.fechaDeBaja > hasta);

const sinAplicar = (c: CobroDelPeriodo): number =>
  c.montoCentavos - c.aplicadoFormalCentavos - c.aplicadoControlCentavos - c.devueltoCentavos;

/**
 * La parte del recibo que es de la clase elegida: lo aplicado a documentos de esa clase y, si el recibo es de ella, lo
 * no aplicado y lo devuelto. Así formal más control da «Todas».
 */
export function parteDeLaClase(cobro: CobroDelPeriodo, clase: FiltroDeClase): number {
  if (clase === 'todas') return cobro.montoCentavos;
  const aplicado = clase === 'formal' ? cobro.aplicadoFormalCentavos : cobro.aplicadoControlCentavos;
  return aplicado + (cobro.clase === clase ? sinAplicar(cobro) + cobro.devueltoCentavos : 0);
}
