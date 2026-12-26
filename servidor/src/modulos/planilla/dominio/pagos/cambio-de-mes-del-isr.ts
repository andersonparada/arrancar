/** Lo que se dice cuando corregir el día de un pago pasa su ISR retenido de un mes a otro. */
import type { AvisoDePago } from './avisos-de-pago.js';
import { fechaEnPalabras, mesConAnio } from './correccion-de-pago.js';

/** Cómo queda el pago a la SAT de un mes contra lo retenido después de corregir. */
export type PagoDelMes = 'sin_pago' | 'cuadrado' | 'falta' | 'sobra';

export interface PagosDeLosMeses {
  origen: PagoDelMes;
  destino: PagoDelMes;
}

export interface CambioDeMes extends PagosDeLosMeses {
  antes: string;
  despues: string;
}

const yaPagado = (dia: string) => `El ISR de ${mesConAnio(dia)} ya se pagó a la SAT`;

const cuadrado = (dia: string) => `${yaPagado(dia)} y con este cambio queda cuadrado con lo pagado.`;

const delOrigen: Record<PagoDelMes, (cambio: CambioDeMes) => string | null> = {
  sin_pago: () => null,
  cuadrado: ({ antes }) => cuadrado(antes),
  falta: ({ antes }) => `${yaPagado(antes)} y todavía falta una parte: pague solo la diferencia, no el total.`,
  sobra: ({ antes, despues }) =>
    `${yaPagado(antes)}. No anule ese pago ni pague otra vez en ${mesConAnio(despues)} sin hablar antes con su contador.`,
};

const delDestino: Record<PagoDelMes, (cambio: CambioDeMes) => string | null> = {
  sin_pago: () => null,
  cuadrado: ({ despues }) => cuadrado(despues),
  falta: ({ despues }) => `${yaPagado(despues)} sin esta parte: falta la diferencia, no el total.`,
  sobra: ({ despues }) => `${yaPagado(despues)} y lo pagado sigue pasando de lo retenido: hable con su contador.`,
};

function sobreLoPagado(cambio: CambioDeMes): string[] {
  const frases = [delOrigen[cambio.origen](cambio), delDestino[cambio.destino](cambio)].filter((f) => f !== null);
  return frases.length ? frases : ['Si alguno de los dos meses ya se declaró, avise a su contador.'];
}

/** Al corregir el día con el ISR contado por pago: de qué mes a cuál pasa y qué no hacer con lo ya pagado. */
export function avisoDeCambioDeMesDelIsr(cambio: CambioDeMes): AvisoDePago[] {
  const { antes, despues } = cambio;
  if (antes.slice(0, 7) === despues.slice(0, 7)) return [];
  const detalle = [
    `El dinero se entregó el ${fechaEnPalabras(despues)}: el ISR retenido pasa de ${mesConAnio(antes)} a ` +
      `${mesConAnio(despues)}.`,
    ...sobreLoPagado(cambio),
    'El IGSS no cambia.',
  ].join(' ');
  return [{ codigo: 'isr_cambia_de_mes', detalle }];
}
