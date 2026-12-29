/** La caminata en el teléfono: las esquinas marcadas y lo que se manda al servidor. Sin Vue. */
import type { EsquinaDeDibujo, NuevoDibujo, Posicion } from '../../servicios/dibujos.api';
import type { EsquinaLeida } from './captura';
import { distanciaEntre } from './figura';

export interface Esquina extends EsquinaLeida {
  nombre: string;
}

export interface Caminata {
  esquinas: Esquina[];
  cerrada: boolean;
  errorDeCierreM: number | null;
}

export const caminataNueva = (): Caminata => ({ esquinas: [], cerrada: false, errorDeCierreM: null });

export const MINIMO_DE_ESQUINAS = 3;
export const puedeCerrar = ({ esquinas, cerrada }: Caminata): boolean =>
  !cerrada && esquinas.length >= MINIMO_DE_ESQUINAS;

export const marcar = (caminata: Caminata, leida: EsquinaLeida): Caminata => ({
  ...caminata,
  esquinas: [...caminata.esquinas, { ...leida, nombre: '' }],
});

/** La figura se cierra marcando otra vez la primera esquina: la distancia entre las dos es el error de cierre. */
export function cerrar(caminata: Caminata, leida: EsquinaLeida): Caminata {
  const primera = caminata.esquinas[0];
  if (!primera || !puedeCerrar(caminata)) return caminata;
  const error = Math.round(distanciaEntre(primera.posicion, leida.posicion) * 10) / 10;
  return { ...caminata, cerrada: true, errorDeCierreM: error };
}

/** Deshacer vuelve a abrir la figura; si estaba abierta, quita la última esquina. */
export function deshacer(caminata: Caminata): Caminata {
  if (caminata.cerrada) return { ...caminata, cerrada: false, errorDeCierreM: null };
  return { ...caminata, esquinas: caminata.esquinas.slice(0, -1) };
}

export const posicionesDe = ({ esquinas }: Caminata): Posicion[] => esquinas.map(({ posicion }) => posicion);

/** Lo que identifica un envío: la misma clave no duplica. */
export interface Envio {
  claveDeIdempotencia: string;
  hechoEl: string;
}

const esquinaPedida = ({ nombre, precisionM, lecturas }: Esquina): EsquinaDeDibujo => ({
  nombre: nombre.trim() || null,
  precisionM,
  lecturas,
  corte: false,
});

export function dibujoDeLaCaminata(caminata: Caminata, envio: Envio): NuevoDibujo {
  return {
    ...envio,
    metodo: 'esquinas',
    sistemaDeOrigen: 'wgs84',
    realizadoPor: null,
    geometria: [[posicionesDe(caminata)]],
    esquinas: caminata.esquinas.map(esquinaPedida),
    precision: null,
    errorDeCierreM: caminata.errorDeCierreM,
  };
}
