import type { DestinoDeLabor, EnlacesDeLabores } from '../../servicios/labores.tipos';
import { CON_LOS_ANIMALES } from './opciones-de-labor';
import { TEXTOS_DE_ENLACE } from './traer-de-cultivos';

export type EnQueSeTrabaja = 'siembra' | 'animales' | 'finca' | 'no_es_del_campo';

/** Lo que la ventana de una labor sabe para preguntar en qué se trabaja. */
export interface PreguntaDeLaLabor {
  preguntar: boolean;
  /** Las labores de Cultivos libres, las parecidas primero. */
  libres: { valor: string; texto: string }[];
  /** La labor de Cultivos con la que ya está enlazada; nulo si no. */
  enlazadaCon: string | null;
  /** Con Ganadería activa se ofrece «Con los animales». */
  conGanado: boolean;
}

export const SIN_PREGUNTA: PreguntaDeLaLabor = { preguntar: false, libres: [], enlazadaCon: null, conGanado: false };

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
  conGanado = false,
): PreguntaDeLaLabor {
  if (!enlaces?.preguntar) return SIN_PREGUNTA;
  const libres = enlaces.libres
    .map((tipo) => ({ valor: tipo.tipoDeLaborId, texto: tipo.nombre }))
    .sort((a, b) => parecido(nombre, b.texto) - parecido(nombre, a.texto) || a.texto.localeCompare(b.texto, 'es'));
  const enlazadaCon = enlaces.enlazadas.find((enlace) => id !== null && enlace.laborId === id)?.nombre ?? null;
  return { preguntar: true, libres, enlazadaCon, conGanado };
}

/** Lo que se aclara de una labor ya enlazada con Cultivos: su jornal va a las siembras, no a los potreros. */
export const notaDeLaEnlazada = ({ conGanado }: PreguntaDeLaLabor): string =>
  conGanado ? 'Para los potreros cree una labor propia, por ejemplo «Chapeo de potreros».' : '';

interface OpcionDeTrabajo {
  valor: EnQueSeTrabaja;
  texto: string;
  ayuda: string;
}

/** Las respuestas posibles. Sin Ganadería no se nombran los animales. */
export function respuestasDeTrabajo(conGanado: boolean): OpcionDeTrabajo[] {
  const animales: OpcionDeTrabajo = {
    valor: 'animales',
    texto: CON_LOS_ANIMALES,
    ayuda: 'Cuidar, ordeñar, dar de comer, vacunar; también cercos y chapeo de potreros. No va a las siembras',
  };
  const finca = conGanado
    ? 'Cercos, caminos, bodega: se reparte entre las siembras. Si es para los animales, elija «Con los animales»'
    : 'Cercos, caminos, bodega: se reparte entre las siembras';
  return [
    { valor: 'siembra', texto: 'En una siembra', ayuda: 'Chapeo, corte, riego, curado, empaque de la cosecha…' },
    ...(conGanado ? [animales] : []),
    { valor: 'finca', texto: 'Para toda la finca', ayuda: finca },
    { valor: 'no_es_del_campo', texto: 'No es del campo', ayuda: '' },
  ];
}

/**
 * Los destinos de lo que no es del campo. Con Ganadería, «Producción» se responde con «Con los animales»: así cada
 * destino guardado corresponde a una sola respuesta.
 */
export function destinosFueraDelCampo(conGanado: boolean): { valor: DestinoDeLabor; texto: string }[] {
  const produccion = { valor: 'produccion' as const, texto: 'Otra producción' };
  return [
    ...(conGanado ? [] : [produccion]),
    { valor: 'administracion', texto: 'Administración' },
    { valor: 'ventas', texto: 'Ventas' },
  ];
}

interface Respuesta {
  enQue: EnQueSeTrabaja | null;
  tipoDeLaborId: string | null;
  destinoDelCosto: DestinoDeLabor | null;
}

function problemaDeLaRespuesta(
  { enQue, tipoDeLaborId, destinoDelCosto }: Respuesta,
  conGanado: boolean,
): Record<string, string> {
  if (enQue === null) return { enQue: 'Diga en qué se trabaja.' };
  if (enQue === 'siembra' && !tipoDeLaborId) return { tipoDeLaborId: TEXTOS_DE_ENLACE.faltaElegir };
  const fuera = destinosFueraDelCampo(conGanado).some(({ valor }) => valor === destinoDelCosto);
  return enQue === 'no_es_del_campo' && !fuera ? { destinoDelCosto: 'Elija el destino.' } : {};
}

/** La pregunta es obligatoria: los campos que faltan por contestar, con su mensaje. */
export function problemasDeLaPregunta(
  respuesta: Respuesta,
  { preguntar, enlazadaCon, conGanado }: PreguntaDeLaLabor,
): Record<string, string> {
  return preguntar && enlazadaCon === null ? problemaDeLaRespuesta(respuesta, conGanado) : {};
}
