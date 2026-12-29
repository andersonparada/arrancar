/** La caminata en el teléfono: las esquinas marcadas y lo que se manda al servidor. Sin Vue. */
import type { EsquinaDeDibujo, NuevoDibujo, Posicion } from '../../servicios/dibujos.api';
import type { EsquinaLeida } from './captura';
import { hastaLaEsquina, type Curva, type Tramo } from './curva';
import { distanciaEntre } from './figura';

export interface Esquina extends EsquinaLeida {
  nombre: string;
  /** La orilla curva que llega a esta esquina desde la anterior. */
  tramo?: Tramo;
}

export interface Caminata {
  esquinas: Esquina[];
  cerrada: boolean;
  errorDeCierreM: number | null;
  /** El lado curvo que se está caminando. */
  curva?: Curva | null;
  /** La orilla curva del último lado, de la última esquina a la primera. */
  cierre?: Tramo | null;
}

export const caminataNueva = (): Caminata => ({ esquinas: [], cerrada: false, errorDeCierreM: null });

/** La orilla que se caminó hasta `llegada`; sin puntos, el lado es recto. */
function tramoDe({ curva }: Caminata, llegada?: Posicion): Tramo | undefined {
  if (!curva) return undefined;
  const { puntos, precisiones } = llegada ? hastaLaEsquina(curva, llegada) : curva;
  return puntos.length > 0 ? { puntos, precisiones } : undefined;
}

export const posicionesDe = ({ esquinas }: Caminata): Posicion[] => esquinas.map(({ posicion }) => posicion);

/** La orilla completa: las esquinas con los puntos de los lados curvos, incluido el que se está caminando. */
export function contornoDe({ esquinas, cierre, curva }: Caminata): Posicion[] {
  const marcado = esquinas.flatMap(({ tramo, posicion }) => [...(tramo?.puntos ?? []), posicion]);
  return [...marcado, ...(cierre?.puntos ?? []), ...(curva?.puntos ?? [])];
}

export const hayCurvas = (caminata: Caminata): boolean =>
  Boolean(caminata.cierre ?? tramoDe(caminata)) || caminata.esquinas.some(({ tramo }) => tramo);

export const MINIMO_DE_ESQUINAS = 3;
/** Con tres esquinas, o con menos si las orillas curvas ya forman una figura. */
export function puedeCerrar(caminata: Caminata): boolean {
  if (caminata.cerrada || caminata.esquinas.length === 0) return false;
  if (caminata.esquinas.length >= MINIMO_DE_ESQUINAS) return true;
  return hayCurvas(caminata) && contornoDe(caminata).length >= MINIMO_DE_ESQUINAS;
}

export const marcar = (caminata: Caminata, leida: EsquinaLeida): Caminata => {
  const tramo = tramoDe(caminata, leida.posicion);
  const esquina: Esquina = { ...leida, nombre: '', ...(tramo && { tramo }) };
  return { ...caminata, esquinas: [...caminata.esquinas, esquina], curva: null };
};

/** La figura se cierra marcando otra vez la primera esquina: la distancia entre las dos es el error de cierre. */
export function cerrar(caminata: Caminata, leida: EsquinaLeida): Caminata {
  const primera = caminata.esquinas[0];
  if (!primera || !puedeCerrar(caminata)) return caminata;
  const error = Math.round(distanciaEntre(primera.posicion, leida.posicion) * 10) / 10;
  return {
    ...caminata,
    cerrada: true,
    errorDeCierreM: error,
    cierre: tramoDe(caminata, primera.posicion) ?? null,
    curva: null,
  };
}

/** Deshacer vuelve a abrir la figura; si estaba abierta, quita la última esquina. */
export function deshacer(caminata: Caminata): Caminata {
  if (caminata.cerrada) return { ...caminata, cerrada: false, errorDeCierreM: null, cierre: null };
  return { ...caminata, esquinas: caminata.esquinas.slice(0, -1), curva: null };
}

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

/** El servidor admite 2000 puntos por contorno: si sobran, se quita uno de cada dos de la orilla. */
const MAXIMO_DE_PUNTOS = 2000;
const acotado = (puntos: Posicion[]): Posicion[] =>
  puntos.length <= MAXIMO_DE_PUNTOS ? puntos : acotado(puntos.filter((_, i) => i % 2 === 0));

function precisionDe({ esquinas, cierre }: Caminata) {
  const todas = [
    ...esquinas.flatMap(({ tramo, precisionM }) => [...(tramo?.precisiones ?? []), precisionM]),
    ...(cierre?.precisiones ?? []),
  ].sort((a, b) => a - b);
  return { tipicaM: todas[Math.floor(todas.length / 2)] ?? 0, peorM: todas.at(-1) ?? 0 };
}

/** Solo esquinas, solo orilla curva o las dos cosas; el servidor calcula el margen distinto en cada caso. */
function metodoDe(caminata: Caminata): 'esquinas' | 'recorrido' | 'mixto' {
  if (!hayCurvas(caminata)) return 'esquinas';
  const todoCurvo = Boolean(caminata.cierre) && caminata.esquinas.slice(1).every(({ tramo }) => tramo);
  return todoCurvo ? 'recorrido' : 'mixto';
}

export function dibujoDeLaCaminata(caminata: Caminata, envio: Envio): NuevoDibujo {
  const metodo = metodoDe(caminata);
  const porEsquinas = metodo === 'esquinas';
  return {
    ...envio,
    metodo,
    sistemaDeOrigen: 'wgs84',
    realizadoPor: null,
    geometria: [[acotado(contornoDe(caminata))]],
    esquinas: porEsquinas ? caminata.esquinas.map(esquinaPedida) : null,
    precision: porEsquinas ? null : precisionDe(caminata),
    errorDeCierreM: caminata.errorDeCierreM,
  };
}
