/** Lógica pura: lo que dice el campo del dinero sin recibo de la ventana de depósito. */
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';

const SIN_CIFRA = 'Ventas de contado y restos de depósitos que todavía no llevó al banco.';

/** El día al que se refiere el tope: «hoy» o, con una fecha anterior escrita, ese día. */
export interface DiaDelTope {
  /** Vacía es hoy. */
  fecha: string;
  hoy: string;
}

const esOtroDia = ({ fecha, hoy }: DiaDelTope): boolean => fecha !== '' && fecha < hoy;

export function ayudaDelDineroSinRecibo(topeCentavos: number | null, alCorregir: boolean, dia: DiaDelTope): string {
  if (topeCentavos === null || topeCentavos < 0) return SIN_CIFRA;
  const monto = formatearMonto(centavosATexto(topeCentavos));
  const otro = esOtroDia(dia) ? formatearFecha(dia.fecha) : null;
  if (alCorregir) return `${otro ? `El ${otro} podía` : 'Hoy puede'} depositar hasta ${monto}. Puede bajarlo.`;
  return topeCentavos === 0 ? sinGuardado(otro) : loGuardado(monto, otro);
}

const sinGuardado = (otro: string | null): string =>
  otro ? `El ${otro} no había dinero guardado sin recibo.` : 'No hay dinero guardado sin recibo.';

const loGuardado = (monto: string, otro: string | null): string =>
  `${otro ? `El ${otro} había` : 'Hay'} ${monto} guardados sin recibo. Escriba solo lo que llevó al banco.`;

/** El aviso de que lo escrito pasa de lo que había el día del depósito. */
export function avisoSobreElTope(sobreCentavos: number, dia: DiaDelTope): string | null {
  if (sobreCentavos <= 0 || !dia.fecha) return null;
  const cuando = esOtroDia(dia) ? `había el ${formatearFecha(dia.fecha)}` : 'hay hoy';
  return (
    `Son ${formatearMonto(centavosATexto(sobreCentavos))} más de lo que ${cuando} de ventas de contado. ` +
    `Si ya los había depositado el ${formatearFecha(dia.fecha)}, escriba por qué se anota hasta ahora.`
  );
}

/** Lo que escribe «Depositar todo»; `null` si no se ofrece: al corregir o sin nada guardado. */
export const montoDeDepositarTodo = (topeCentavos: number | null, alCorregir: boolean): string | null =>
  !alCorregir && topeCentavos !== null && topeCentavos > 0 ? centavosATexto(topeCentavos) : null;
