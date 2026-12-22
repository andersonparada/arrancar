import { CosechaAnteriorAlCierre, SubproductoFueraDeVentana } from './errores-de-cosechas.js';

/** Cómo entra un subproducto de un ciclo cerrado (`cultivos.cosechas.subproducto_tras_cierre`, sin `rechazar`). */
export type ModoTrasCierre = 'costo_cero' | 'otros_ingresos';

const MILISEGUNDOS_POR_DIA = 86_400_000;

/** Los días corridos de `desde` a `hasta`, ambas fechas `AAAA-MM-DD`. */
export function diasEntre(desde: string, hasta: string): number {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MILISEGUNDOS_POR_DIA);
}

/** La fecha `AAAA-MM-DD` como se lee en Guatemala: `dd/mm/aaaa`. */
export function enDiaMesAnio(fecha: string): string {
  const [anio, mes, dia] = fecha.split('-');
  return `${dia}/${mes}/${anio}`;
}

/** La fecha `AAAA-MM-DD` que queda `dias` días después de `fecha`. */
export function sumarDias(fecha: string, dias: number): string {
  return new Date(Date.parse(`${fecha}T00:00:00Z`) + dias * MILISEGUNDOS_POR_DIA).toISOString().slice(0, 10);
}

/**
 * Un subproducto del ciclo cerrado se recibe solo con fecha de cosecha desde el cierre (no se cambia un cierre hecho) y
 * hasta `dias` días después del cierre, contados hasta hoy.
 * @throws CosechaAnteriorAlCierre si la fecha de la cosecha es anterior al cierre.
 * @throws SubproductoFueraDeVentana si el ciclo cerró hace más de `dias` días.
 */
export function exigirDentroDeLaVentana(entrada: { fechaDeCierre: string; fecha: string; hoy: string; dias: number }) {
  const { fechaDeCierre, fecha, hoy, dias } = entrada;
  if (fecha < fechaDeCierre) throw new CosechaAnteriorAlCierre(fechaDeCierre);
  if (diasEntre(fechaDeCierre, hoy) > dias)
    throw new SubproductoFueraDeVentana(enDiaMesAnio(sumarDias(fechaDeCierre, dias)));
}
