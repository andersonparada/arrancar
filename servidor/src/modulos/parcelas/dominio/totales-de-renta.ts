import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { EstadoDeCuota } from './cuota-de-renta.js';
import type { LadoDeContrato } from './datos-de-contrato.js';

/** Lo que el calendario necesita de una cuota para sumarla. */
export interface CuotaParaTotales {
  /** Recibido: la empresa paga; otorgado: la empresa cobra. */
  lado: LadoDeContrato;
  estado: EstadoDeCuota;
  monto: string | null;
  moneda: string | null;
  cantidad: string | null;
  producto: string | null;
  unidadDeEspecie: string | null;
}

/** Un total del calendario: por lado y por moneda (dinero) o producto y unidad (especie), con cada estado por separado. */
export interface TotalDeRenta {
  /** Lo que se paga y lo que se cobra nunca se suman juntos. */
  lado: LadoDeContrato;
  tipo: 'moneda' | 'especie';
  /** `GTQ`, o «maíz (quintales)». */
  etiqueta: string;
  pendiente: string;
  documentada: string;
  omitida: string;
}

type Acumulado = Record<EstadoDeCuota, number>;
type Grupo = { lado: LadoDeContrato; etiqueta: string; suma: Acumulado };
type Grupos = Map<string, Grupo>;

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
  grupos: Grupos,
  clave: { lado: LadoDeContrato; etiqueta: string },
  aporte: { estado: EstadoDeCuota; cantidad: number },
): void {
  const llave = `${clave.lado}|${clave.etiqueta}`;
  const grupo = grupos.get(llave) ?? { ...clave, suma: { pendiente: 0, documentada: 0, omitida: 0 } };
  grupo.suma[aporte.estado] += aporte.cantidad;
  grupos.set(llave, grupo);
}

function etiquetaDeEspecie(cuota: CuotaParaTotales): string {
  const producto = cuota.producto ?? 'Especie';
  return cuota.unidadDeEspecie ? `${producto} (${cuota.unidadDeEspecie})` : producto;
}

function comoTotales(tipo: TotalDeRenta['tipo'], grupos: Grupos, texto: (cantidad: number) => string): TotalDeRenta[] {
  return [...grupos.values()]
    .sort((a, b) => a.lado.localeCompare(b.lado) || a.etiqueta.localeCompare(b.etiqueta, 'es'))
    .map(({ lado, etiqueta, suma }) => ({
      tipo,
      lado,
      etiqueta,
      pendiente: texto(suma.pendiente),
      documentada: texto(suma.documentada),
      omitida: texto(suma.omitida),
    }));
}

/**
 * Suma las cuotas por lado y moneda (en centavos enteros) y por lado, producto y unidad (en milésimas). Lo que se
 * paga y lo que se cobra no se mezclan. Una cuota de porcentaje de la cosecha no tiene monto ni cantidad y no suma.
 */
export function totalesDeRenta(cuotas: CuotaParaTotales[]): TotalDeRenta[] {
  const dinero: Grupos = new Map();
  const especie: Grupos = new Map();
  for (const cuota of cuotas) {
    const { lado, estado } = cuota;
    if (cuota.monto !== null && cuota.moneda)
      sumarEn(dinero, { lado, etiqueta: cuota.moneda }, { estado, cantidad: aCentavos(cuota.monto) });
    else if (cuota.cantidad !== null)
      sumarEn(especie, { lado, etiqueta: etiquetaDeEspecie(cuota) }, { estado, cantidad: aMilesimas(cuota.cantidad) });
  }
  return [...comoTotales('moneda', dinero, deCentavos), ...comoTotales('especie', especie, deMilesimas)];
}
