import type { DestinoDeLabor, EnlacesDeLabores } from '../../servicios/labores.tipos';
import { TEXTOS_DE_ENLACE } from './traer-de-cultivos';

export type EnQueSeTrabaja = 'siembra' | 'finca' | 'no_es_del_campo';

/** Lo que la ventana de una labor sabe para preguntar en qué se trabaja. */
export interface PreguntaDeLaLabor {
  preguntar: boolean;
  /** Las labores de Cultivos libres, las parecidas primero. */
  libres: { valor: string; texto: string }[];
  /** La labor de Cultivos con la que ya está enlazada; nulo si no. */
  enlazadaCon: string | null;
}

export const SIN_PREGUNTA: PreguntaDeLaLabor = { preguntar: false, libres: [], enlazadaCon: null };

const palabras = (nombre: string): string[] =>
  nombre
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .split(/\s+/)
    .filter((palabra) => palabra.length > 3);

function parecido(nombre: string, otro: string): number {
  const suyas = palabras(nombre);
  return palabras(otro).filter((palabra) => suyas.includes(palabra)).length;
}

export function preguntaDeLaLabor(
  enlaces: EnlacesDeLabores | null,
  { id, nombre }: { id: string | null; nombre: string },
): PreguntaDeLaLabor {
  if (!enlaces?.preguntar) return SIN_PREGUNTA;
  const libres = enlaces.libres
    .map((tipo) => ({ valor: tipo.tipoDeLaborId, texto: tipo.nombre }))
    .sort((a, b) => parecido(nombre, b.texto) - parecido(nombre, a.texto) || a.texto.localeCompare(b.texto, 'es'));
  const enlazadaCon = enlaces.enlazadas.find((enlace) => id !== null && enlace.laborId === id)?.nombre ?? null;
  return { preguntar: true, libres, enlazadaCon };
}

/** Los destinos de lo que no es del campo. No nombra el ganado si la empresa no lo lleva. */
export const destinosFueraDelCampo = (conGanado: boolean): { valor: DestinoDeLabor; texto: string }[] => [
  { valor: 'produccion', texto: conGanado ? 'Ganado u otra producción' : 'Otra producción' },
  { valor: 'administracion', texto: 'Administración' },
  { valor: 'ventas', texto: 'Ventas' },
];

interface Respuesta {
  enQue: EnQueSeTrabaja | null;
  tipoDeLaborId: string | null;
  destinoDelCosto: DestinoDeLabor | null;
}

function problemaDeLaRespuesta({ enQue, tipoDeLaborId, destinoDelCosto }: Respuesta): Record<string, string> {
  if (enQue === null) return { enQue: 'Diga en qué se trabaja.' };
  if (enQue === 'siembra' && !tipoDeLaborId) return { tipoDeLaborId: TEXTOS_DE_ENLACE.faltaElegir };
  const fuera = destinoDelCosto !== null && destinoDelCosto !== 'comun_del_campo';
  return enQue === 'no_es_del_campo' && !fuera ? { destinoDelCosto: 'Elija el destino.' } : {};
}

/** La pregunta es obligatoria: los campos que faltan por contestar, con su mensaje. */
export function problemasDeLaPregunta(
  respuesta: Respuesta,
  { preguntar, enlazadaCon }: PreguntaDeLaLabor,
): Record<string, string> {
  return preguntar && enlazadaCon === null ? problemaDeLaRespuesta(respuesta) : {};
}

/** «a», «a y b», «a, b y c». */
export const enumerar = (partes: string[]): string =>
  partes.length < 2 ? (partes[0] ?? '') : `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
