import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DineroMovidoPorCompra } from '../../core/contratos/libro-de-compras-dinero-guardado.contratos.js';
import type { SentidoDelPago } from './pago-de-documento.js';

const MESES = [
  ...['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio'],
  ...['julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'],
];

/** `2027-01-11` es «11 de enero». */
export function diaEscrito(fecha: string): string {
  const [, mes, dia] = fecha.split('-');
  return `${Number(dia)} de ${MESES[Number(mes) - 1]}`;
}

/** `112000` centavos es «Q1,120.00». */
export const quetzales = (centavos: number): string => `Q${deCentavos(centavos).replace(/\B(?=(\d{3})+\.)/g, ',')}`;

const FALTANTE_QUE_PUDO_SER = 'Si ese faltante era este pago, pida que anulen el ajuste y cuenten de nuevo.';
export const SOBRANTE_QUE_PUDO_SER =
  'Después de ese pago se anotó un sobrante. Si era este dinero, pida que anulen el ajuste y cuenten de nuevo.';
export const ANOTE_LA_SALIDA_APARTE = 'Si salió del dinero guardado, anote la salida aparte.';
export const ANULE_LA_SALIDA_A_MANO = 'Recuerde anular en Dinero guardado la salida que anotó por este pago.';

const CAUSAS = { dia_contado: 'El dinero de ese día ya se contó.', mes_cerrado: 'Ese mes ya está cerrado.' } as const;

interface MovidoPorAvisar {
  sentido: SentidoDelPago;
  fecha: string;
  montoCentavos: number;
  movido: DineroMovidoPorCompra;
}

/** Lo que se le dice a quien anotó el pago o la devolución que movió el dinero guardado. */
export function avisosDelDineroMovido({ sentido, fecha, montoCentavos, movido }: MovidoPorAvisar): string[] {
  const esPago = sentido === 'pago';
  const monto = quetzales(montoCentavos);
  const listo = esPago ? `Listo. ${monto} bajaron del dinero guardado.` : `${monto} entraron al dinero guardado.`;
  const factura = esPago
    ? `La factura queda pagada el ${diaEscrito(fecha)} y la salida, con fecha de hoy.`
    : `La devolución queda el ${diaEscrito(fecha)} y la entrada, con fecha de hoy.`;
  const conFechaDeHoy = movido.causa ? [`${CAUSAS[movido.causa]} ${factura}`] : [listo];
  return [...conFechaDeHoy, ...(movido.faltanteAjustado ? [FALTANTE_QUE_PUDO_SER] : []), ...movido.avisos];
}

export function avisoDeLaReversa(sentido: SentidoDelPago, montoCentavos: number): string {
  const monto = quetzales(montoCentavos);
  return sentido === 'pago' ? `${monto} vuelven al dinero guardado.` : `${monto} vuelven a salir del dinero guardado.`;
}
