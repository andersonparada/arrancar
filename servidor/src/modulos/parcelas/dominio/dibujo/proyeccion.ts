/**
 * Transversa de Mercator sobre WGS84 con las series de Krüger (directa e inversa), sin PostGIS ni bibliotecas. La copia
 * del cliente (`composables/dibujos/proyeccion.ts`) se prueba con los mismos puntos.
 */

/** Longitud y latitud en grados, en el orden de GeoJSON. */
export type Posicion = [number, number];

export interface Punto {
  x: number;
  y: number;
}

export const SISTEMAS_PLANOS = ['gtm', 'utm15', 'utm16'] as const;
export type SistemaPlano = (typeof SISTEMAS_PLANOS)[number];

const PARAMETROS: Record<SistemaPlano, { meridiano: number; factor: number }> = {
  gtm: { meridiano: -90.5, factor: 0.9998 },
  utm15: { meridiano: -93, factor: 0.9996 },
  utm16: { meridiano: -87, factor: 0.9996 },
};

const ESTE_FALSO = 500_000;
const SEMIEJE = 6_378_137;
const ACHATAMIENTO = 1 / 298.257223563;
const n = ACHATAMIENTO / (2 - ACHATAMIENTO);
const EXCENTRICIDAD = Math.sqrt(ACHATAMIENTO * (2 - ACHATAMIENTO));
const RADIO = (SEMIEJE / (1 + n)) * (1 + n ** 2 / 4 + n ** 4 / 64);

const ALFA = [
  n / 2 - (2 / 3) * n ** 2 + (5 / 16) * n ** 3 + (41 / 180) * n ** 4,
  (13 / 48) * n ** 2 - (3 / 5) * n ** 3 + (557 / 1440) * n ** 4,
  (61 / 240) * n ** 3 - (103 / 140) * n ** 4,
  (49561 / 161280) * n ** 4,
];
const BETA = [
  n / 2 - (2 / 3) * n ** 2 + (37 / 96) * n ** 3 - (1 / 360) * n ** 4,
  (1 / 48) * n ** 2 + (1 / 15) * n ** 3 - (437 / 1440) * n ** 4,
  (17 / 480) * n ** 3 - (37 / 840) * n ** 4,
  (4397 / 161280) * n ** 4,
];
const DELTA = [
  2 * n - (2 / 3) * n ** 2 - 2 * n ** 3 + (116 / 45) * n ** 4,
  (7 / 3) * n ** 2 - (8 / 5) * n ** 3 - (227 / 45) * n ** 4,
  (56 / 15) * n ** 3 - (136 / 35) * n ** 4,
  (4279 / 630) * n ** 4,
];

const aRadianes = (grados: number): number => (grados * Math.PI) / 180;
const aGrados = (radianes: number): number => (radianes * 180) / Math.PI;

/** Suma la serie sobre las dos coordenadas de Gauss-Schreiber. */
function serie(coeficientes: number[], xi: number, eta: number): { xi: number; eta: number } {
  return coeficientes.reduce(
    (suma, c, i) => {
      const k = 2 * (i + 1);
      return {
        xi: suma.xi + c * Math.sin(k * xi) * Math.cosh(k * eta),
        eta: suma.eta + c * Math.cos(k * xi) * Math.sinh(k * eta),
      };
    },
    { xi: 0, eta: 0 },
  );
}

/** De longitud y latitud a metros del sistema. */
export function proyectar(sistema: SistemaPlano, [longitud, latitud]: Posicion): Punto {
  const { meridiano, factor } = PARAMETROS[sistema];
  const seno = Math.sin(aRadianes(latitud));
  const t = Math.sinh(Math.atanh(seno) - EXCENTRICIDAD * Math.atanh(EXCENTRICIDAD * seno));
  const dl = aRadianes(longitud - meridiano);
  const xi = Math.atan2(t, Math.cos(dl));
  const eta = Math.atanh(Math.sin(dl) / Math.sqrt(1 + t * t));
  const suma = serie(ALFA, xi, eta);
  return { x: ESTE_FALSO + factor * RADIO * (eta + suma.eta), y: factor * RADIO * (xi + suma.xi) };
}

/** De metros del sistema a longitud y latitud. */
export function desproyectar(sistema: SistemaPlano, { x, y }: Punto): Posicion {
  const { meridiano, factor } = PARAMETROS[sistema];
  const xi = y / (factor * RADIO);
  const eta = (x - ESTE_FALSO) / (factor * RADIO);
  const suma = serie(BETA, xi, eta);
  const xiP = xi - suma.xi;
  const etaP = eta - suma.eta;
  const chi = Math.asin(Math.sin(xiP) / Math.cosh(etaP));
  const latitud = DELTA.reduce((total, d, i) => total + d * Math.sin(2 * (i + 1) * chi), chi);
  return [meridiano + aGrados(Math.atan2(Math.sinh(etaP), Math.cos(xiP))), aGrados(latitud)];
}
