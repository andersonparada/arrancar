import { dividirRedondeado } from '../../dominio/costeo/escalas.js';
import { deCentavosEnteros, deDiezmilesimas, deMillonesimas } from '../../dominio/decimales.js';
import { ETIQUETA_DE_TIPO_DE_INVENTARIO, type TipoDeInventario } from '../../dominio/tipos-de-inventario.js';

/** Cantidad con 4 decimales, dinero con 2 y costo unitario con 6, como viajan en toda la API. */
export const textoDeCantidad = deDiezmilesimas;
export const textoDeDinero = deCentavosEnteros;
export const textoDeCosto = deMillonesimas;

export const nombreDelTipo = (tipo: TipoDeInventario): string => ETIQUETA_DE_TIPO_DE_INVENTARIO[tipo];

/** «1 día», «30 días»: el número con su palabra en singular o plural. */
export const contado = (cantidad: number, [singular, plural]: readonly [string, string]): string =>
  `${cantidad} ${cantidad === 1 ? singular : plural}`;

export const DIAS = ['día', 'días'] as const;
export const MESES = ['mes', 'meses'] as const;

export const siONo = (valor: boolean): string => (valor ? 'Sí' : 'No');

/** Un cociente `a / b` con dos decimales (`b` mayor que cero), sin coma flotante. */
export function cocienteConDosDecimales(a: bigint, b: bigint): string {
  const centesimas = dividirRedondeado(a * 100n, b);
  const signo = centesimas < 0n ? '-' : '';
  const absoluto = centesimas < 0n ? -centesimas : centesimas;
  return `${signo}${absoluto / 100n}.${(absoluto % 100n).toString().padStart(2, '0')}`;
}

/** Cuántos días de inventario equivalen a una existencia media con esas salidas en `dias` días (enteros). */
export function diasDeInventario(existenciaMedia: bigint, salidas: bigint, dias: number): number | null {
  if (salidas <= 0n || existenciaMedia <= 0n) return null;
  return Number(dividirRedondeado(existenciaMedia * BigInt(dias), salidas));
}

/** Cuántos días hay entre dos fechas `aaaa-mm-dd`, contando ambos extremos. */
export function diasEntre(desde: string, hasta: string): number {
  const milisegundos = new Date(`${hasta}T00:00:00Z`).getTime() - new Date(`${desde}T00:00:00Z`).getTime();
  return Math.round(milisegundos / 86_400_000) + 1;
}
