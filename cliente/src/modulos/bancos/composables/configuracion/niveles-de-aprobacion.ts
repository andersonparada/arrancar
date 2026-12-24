import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';

/** Un nivel como se escribe en la pantalla. */
export interface NivelEscrito {
  desde: string;
  aprobadores: 1 | 2;
}

export interface NivelDeAprobacion {
  desde: string;
  aprobadores: 1 | 2;
}

export const OPCIONES_DE_APROBADORES: { valor: 1 | 2; texto: string }[] = [
  { valor: 1, texto: '1 aprobador' },
  { valor: 2, texto: '2 aprobadores' },
];

/** «5,000» o «Q 5000» → `5000.00`, que es como lo pide el servidor; `null` si no es un monto o la coma está mal puesta. */
export function montoNormalizado(texto: string): string | null {
  const limpio = sinMiles(texto).trim();
  const partes = /^(\d{1,12})(?:\.(\d{0,2}))?$/.exec(limpio);
  if (!partes) return null;
  const enteros = partes[1]!.replace(/^0+(?=\d)/, '');
  return `${enteros}.${(partes[2] ?? '').padEnd(2, '0')}`;
}

const comoLista = (valor: unknown) => (Array.isArray(valor) ? (valor as NivelDeAprobacion[]) : []);

export const nivelesEscritos = (valor: unknown): NivelEscrito[] => comoLista(valor).map((nivel) => ({ ...nivel }));

/** Lo que se guarda; `null` si falta algún monto. El orden entre niveles lo revisa el servidor. */
export function nivelesParaGuardar(escritos: NivelEscrito[]): NivelDeAprobacion[] | null {
  const niveles = escritos.map(({ desde, aprobadores }) => ({ desde: montoNormalizado(desde), aprobadores }));
  return niveles.every((nivel): nivel is NivelDeAprobacion => nivel.desde !== null) && niveles.length ? niveles : null;
}

export const formatoDeNiveles = (valor: unknown): string =>
  comoLista(valor)
    .map((n) => `Desde ${formatearMonto(n.desde, 'GTQ')}: ${OPCIONES_DE_APROBADORES[n.aprobadores - 1]?.texto ?? ''}`)
    .join(' · ');
