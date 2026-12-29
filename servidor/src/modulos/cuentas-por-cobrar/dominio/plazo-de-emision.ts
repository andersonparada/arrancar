import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';

/** Cuántos días después de la venta se avisa y hasta cuántos se admite facturarla con su fecha. */
export interface PlazoDeEmision {
  diasDeAviso: number;
  diasMaximos: number;
}

export class FueraDelPlazoDeEmision extends ReglaDeNegocioInfringida {
  readonly codigo = 'fuera_del_plazo_de_emision';
}

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Días calendario entre dos fechas `aaaa-mm-dd`. */
export const diasEntre = (desde: string, hasta: string): number =>
  Math.round((Date.parse(hasta) - Date.parse(desde)) / MILISEGUNDOS_POR_DIA);

export const pasoElPlazo = (fecha: string, hoy: string, { diasMaximos }: PlazoDeEmision): boolean =>
  diasEntre(fecha, hoy) > diasMaximos;

/** @throws FueraDelPlazoDeEmision si con esa fecha la factura ya no se certificaría. */
export function exigirDentroDelPlazo(fecha: string, hoy: string, plazo: PlazoDeEmision): void {
  if (!pasoElPlazo(fecha, hoy, plazo)) return;
  throw new FueraDelPlazoDeEmision(
    `Pasaron más de ${plazo.diasMaximos} días desde esa fecha: ya no se puede facturar con ella.`,
  );
}

export function avisosDeLaFecha(fecha: string, hoy: string, plazo: PlazoDeEmision): string[] {
  const dias = diasEntre(fecha, hoy);
  if (dias < plazo.diasDeAviso) return [];
  return [
    `La factura lleva una fecha de hace ${dias} días: certifíquela pronto, que el plazo es de ${plazo.diasMaximos}.`,
  ];
}
