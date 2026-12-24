import type { CifrasDeLaCorreccion } from '../../../dominio/cobros/tope-de-la-correccion.js';
import type { DineroGuardado } from '../../puertos/puerto-del-dinero-guardado.js';

export interface ReversaDelAnterior {
  /** Desde cuándo vuelve a estar guardado. */
  fechaDeReversa: string;
  totalCentavos: number;
  montoSinReciboCentavos: number;
}

const diaAntes = (fecha: string): string =>
  new Date(Date.parse(`${fecha}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);

/** El menor saldo entre dos fechas con la reversa ya contada: desde su día hay `total` más guardado. */
async function menorCon(dinero: DineroGuardado, rango: [string, string], reversa: ReversaDelAnterior): Promise<number> {
  const [desde, hasta] = rango;
  const { fechaDeReversa, totalCentavos } = reversa;
  if (hasta < fechaDeReversa) return dinero.menorSaldo(desde, hasta);
  if (desde >= fechaDeReversa) return (await dinero.menorSaldo(desde, hasta)) + totalCentavos;
  const antes = await dinero.menorSaldo(desde, diaAntes(fechaDeReversa));
  return Math.min(antes, (await dinero.menorSaldo(fechaDeReversa, hasta)) + totalCentavos);
}

/** Desde la reversa, sus recibos vuelven a estar pendientes: el resto solo sube por lo que llevaba sin recibo. */
async function restoCon(dinero: DineroGuardado, fecha: string, reversa: ReversaDelAnterior): Promise<number> {
  const extra = fecha >= reversa.fechaDeReversa ? reversa.montoSinReciboCentavos : 0;
  return (await dinero.restoAl(fecha)) + extra;
}

export interface FechasDeLaCorreccion {
  fecha: string;
  fechaDelAnterior: string;
  hoy: string;
}

/** Las cifras con las que se mide el depósito nuevo, sin escribir todavía la reversa del anterior. */
export async function cifrasDeLaCorreccion(
  dinero: DineroGuardado,
  { fecha, fechaDelAnterior, hoy }: FechasDeLaCorreccion,
  reversa: ReversaDelAnterior,
): Promise<CifrasDeLaCorreccion> {
  const antes = fecha < fechaDelAnterior;
  return {
    restoDeSuFechaCentavos: await restoCon(dinero, fecha, reversa),
    restoDeHoyCentavos: await restoCon(dinero, hoy, reversa),
    menorHastaHoyCentavos: await menorCon(dinero, [fecha, hoy], reversa),
    menorAntesDelAnteriorCentavos: antes ? await menorCon(dinero, [fecha, diaAntes(fechaDelAnterior)], reversa) : null,
    menorDesdeElAnteriorCentavos: await menorCon(dinero, [fechaDelAnterior, hoy], reversa),
  };
}
