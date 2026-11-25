import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { EstadoDeCuota } from './cuota-de-renta.js';

/** Lo que el calendario necesita de una cuota para sumarla. */
export interface CuotaParaTotales {
  estado: EstadoDeCuota;
  monto: string | null;
  moneda: string | null;
  cantidad: string | null;
  producto: string | null;
  unidadDeEspecie: string | null;
}

/** Un total del calendario: por moneda (dinero) o por producto y unidad (especie), con cada estado por separado. */
export interface TotalDeRenta {
  tipo: 'moneda' | 'especie';
  /** `GTQ`, o «maíz (quintales)». */
  etiqueta: string;
  pendiente: string;
  documentada: string;
  omitida: string;
}

type Acumulado = Record<EstadoDeCuota, number>;

/** Las milésimas enteras de una cantidad con hasta tres decimales (`"12.5"` → 12500). */
export function aMilesimas(cantidad: string): number {
  const [enteros = '0', decimales = ''] = cantidad.trim().split('.');
  return Number(enteros) * 1000 + Number(decimales.padEnd(3, '0').slice(0, 3));
}

/** Milésimas enteras como texto con tres decimales. */
export function deMilesimas(milesimas: number): string {
  return `${Math.trunc(milesimas / 1000)}.${String(milesimas % 1000).padStart(3, '0')}`;
}

function sumarEn(
  mapa: Map<string, Acumulado>,
  clave: string,
  aporte: { estado: EstadoDeCuota; cantidad: number },
): void {
  const actual = mapa.get(clave) ?? { pendiente: 0, documentada: 0, omitida: 0 };
  actual[aporte.estado] += aporte.cantidad;
  mapa.set(clave, actual);
}

function etiquetaDeEspecie(cuota: CuotaParaTotales): string {
  const producto = cuota.producto ?? 'Especie';
  return cuota.unidadDeEspecie ? `${producto} (${cuota.unidadDeEspecie})` : producto;
}

function comoTotales(
  tipo: TotalDeRenta['tipo'],
  mapa: Map<string, Acumulado>,
  texto: (cantidad: number) => string,
): TotalDeRenta[] {
  return [...mapa.entries()]
    .sort(([a], [b]) => a.localeCompare(b, 'es'))
    .map(([etiqueta, suma]) => ({
      tipo,
      etiqueta,
      pendiente: texto(suma.pendiente),
      documentada: texto(suma.documentada),
      omitida: texto(suma.omitida),
    }));
}

/**
 * Suma las cuotas por moneda (en centavos enteros) y por producto con su unidad (en milésimas). Una cuota de
 * porcentaje de la cosecha no tiene monto ni cantidad y no suma.
 */
export function totalesDeRenta(cuotas: CuotaParaTotales[]): TotalDeRenta[] {
  const dinero = new Map<string, Acumulado>();
  const especie = new Map<string, Acumulado>();
  for (const cuota of cuotas) {
    if (cuota.monto !== null && cuota.moneda)
      sumarEn(dinero, cuota.moneda, { estado: cuota.estado, cantidad: aCentavos(cuota.monto) });
    else if (cuota.cantidad !== null) {
      sumarEn(especie, etiquetaDeEspecie(cuota), { estado: cuota.estado, cantidad: aMilesimas(cuota.cantidad) });
    }
  }
  return [...comoTotales('moneda', dinero, deCentavos), ...comoTotales('especie', especie, deMilesimas)];
}
