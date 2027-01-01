import { esMayor, esPositiva, sinCeros, sumar } from '../cantidades';
import { unidadSegun } from '@/modulos/core/utilidades/unidades';
import {
  conCantidad,
  cuadraElRendimiento,
  propuestaDe,
  usadaDe,
  type EdicionDeLote,
  type FilaDeLote,
  type Respuesta,
} from './edicion-de-lote';

/** Lo que el servidor dice que se aparta de la receta y falta explicar. */
export interface DiferenciasPorExplicar {
  ingredientes: { renglonId: string; nombre: string }[];
  rendimiento: boolean;
  /** Con varios productos: lo que se obtuvo y lo normal. */
  aprovechamiento?: Aprovechamiento;
}

export interface Aprovechamiento {
  forma: 'porcentaje' | 'materia_por_unidad';
  obtenido: number;
  normal: number;
}

export type Contestacion = 'normal' | 'perdio' | 'anote_mal';

/** Lee los detalles del error `falta_explicar_la_diferencia`; `null` si no tienen esa forma. */
export function diferenciasDe(detalles: unknown): DiferenciasPorExplicar | null {
  const { ingredientes, rendimiento, aprovechamiento } = (detalles ?? {}) as Partial<DiferenciasPorExplicar>;
  if (!Array.isArray(ingredientes)) return null;
  return { ingredientes, rendimiento: rendimiento === true, ...(aprovechamiento ? { aprovechamiento } : {}) };
}

/** «Se echó a perder o se dañó» solo tiene sentido si se sacó más de lo normal. */
export const sacoMas = (fila: FilaDeLote): boolean => esMayor(fila.cantidad || '0', propuestaDe(fila));

/** Todo lo que salió de la tanda, bueno y dañado: es lo que el servidor compara con lo preparado. */
const salidaTotal = ({ producida, danada }: EdicionDeLote): string => sumar(producida, danada);

export const salieronMenos = (edicion: EdicionDeLote): boolean =>
  esMayor(edicion.preparada || '0', salidaTotal(edicion));

export const salieronDeMas = (edicion: EdicionDeLote): boolean =>
  esMayor(salidaTotal(edicion), edicion.preparada || '0');

/**
 * Cambiar lo dañado anula lo respondido sobre el rendimiento, salvo «se echó a perder» mientras lo dañado todavía
 * pueda explicar la diferencia (con más salida que lo preparado ya no la explica).
 */
export function conDanado(edicion: EdicionDeLote, danada: string): EdicionDeLote {
  const nueva = { ...edicion, danada };
  const sigue = nueva.respuestaDelRendimiento === 'perdio' && !salieronDeMas(nueva);
  return { ...nueva, respuestaDelRendimiento: sigue ? 'perdio' : null };
}

export function contestarIngrediente(fila: FilaDeLote, contestacion: Contestacion): FilaDeLote {
  if (contestacion === 'anote_mal') return conCantidad(fila, propuestaDe(fila));
  return { ...fila, respuesta: contestacion as Respuesta };
}

/** Sin la pregunta de un ingrediente (o, con `null`, la del rendimiento); `null` si ya no queda ninguna. */
export function sinPregunta(por: DiferenciasPorExplicar, renglonId: string | null): DiferenciasPorExplicar | null {
  const ingredientes = por.ingredientes.filter((i) => i.renglonId !== renglonId);
  const rendimiento = por.rendimiento && renglonId !== null;
  const { aprovechamiento } = por;
  const extra = rendimiento && aprovechamiento ? { aprovechamiento } : {};
  return ingredientes.length || rendimiento ? { ingredientes, rendimiento, ...extra } : null;
}

const seCorrigio = (antes: FilaDeLote | undefined, ahora: FilaDeLote | undefined): boolean =>
  !ahora || ahora.cantidad !== antes?.cantidad || ahora.articuloId !== antes.articuloId;

const pesosDe = ({ productos }: EdicionDeLote): string => productos.map((p) => p.buena).join('|');

/** Lo dañado y lo derramado también cambian lo aprovechado; con «se perdió» anotarlos es justo lo pedido. */
function cambioLoAprovechado(antes: EdicionDeLote, ahora: EdicionDeLote): boolean {
  const perdido = (e: EdicionDeLote) => [...e.productos.map((p) => p.danada), ...e.filas.map((f) => f.perdida)].join();
  if (pesosDe(antes) !== pesosDe(ahora)) return true;
  return ahora.respuestaDelRendimiento !== 'perdio' && !!ahora.productos.length && perdido(antes) !== perdido(ahora);
}

/** Lo que se corrigió ya no se pregunta: al guardar, el servidor vuelve a decidir. */
export function preguntasVigentes(
  por: DiferenciasPorExplicar,
  antes: EdicionDeLote,
  ahora: EdicionDeLote,
): DiferenciasPorExplicar | null {
  const fila = (edicion: EdicionDeLote, id: string) => edicion.filas.find((f) => f.renglonId === id);
  const corregidos: (string | null)[] = por.ingredientes
    .map((i) => i.renglonId)
    .filter((id) => seCorrigio(fila(antes, id), fila(ahora, id)));
  if (antes.producida !== ahora.producida || antes.preparada !== ahora.preparada) corregidos.push(null);
  if (cambioLoAprovechado(antes, ahora)) corregidos.push(null);
  return corregidos.reduce<DiferenciasPorExplicar | null>((quedan, id) => quedan && sinPregunta(quedan, id), por);
}

/** Si el servidor pregunta algo que no estaba a la vista. */
export const hayPreguntaNueva = (nuevas: DiferenciasPorExplicar, antes: DiferenciasPorExplicar): boolean =>
  (nuevas.rendimiento && !antes.rendimiento) ||
  nuevas.ingredientes.some((n) => antes.ingredientes.every((a) => a.renglonId !== n.renglonId));

/** Con algo echado a perder, lo que se compara es lo que fue al producto, no lo sacado. */
export function tituloDeIngrediente(fila: FilaDeLote): string {
  const normal = propuestaDe(fila);
  if (!esPositiva(fila.perdida || '0')) return `${fila.nombre}: sacó ${fila.cantidad || '0'} y lo normal son ${normal}`;
  const usada = usadaDe(fila, false);
  return `${fila.nombre}: al producto fueron ${usada} y lo normal son ${normal}; se echaron a perder ${fila.perdida}`;
}

/** Con «Anoté mal» lo que salió queda vacío, para escribirlo de nuevo. */
export function contestarRendimiento(edicion: EdicionDeLote, contestacion: Contestacion): EdicionDeLote {
  if (contestacion === 'anote_mal') return { ...edicion, producida: '', respuestaDelRendimiento: null };
  return { ...edicion, respuestaDelRendimiento: contestacion };
}

/** Quedan preguntas sin contestar, o contestadas «se perdió» sin decir cuánto. */
export function preguntasPendientes(edicion: EdicionDeLote, por: DiferenciasPorExplicar): boolean {
  if (edicion.sePerdioTodo) return false;
  const deFilas = por.ingredientes.some(({ renglonId }) => {
    const fila = edicion.filas.find((f) => f.renglonId === renglonId);
    if (!fila) return false;
    return fila.respuesta === null || (fila.respuesta === 'perdio' && !esMayor(fila.perdida || '0', '0'));
  });
  const { respuestaDelRendimiento: respuesta, danada } = edicion;
  const delRendimiento =
    por.rendimiento &&
    !cuadraElRendimiento(edicion) &&
    (respuesta === null || (respuesta === 'perdio' && !esMayor(danada || '0', '0')));
  return deFilas || delRendimiento;
}

const textoDeLaTanda = (cantidad: string, unidad: string): string =>
  `${sinCeros(cantidad || '0')} ${unidadSegun(cantidad || '0', unidad)}`;

/** Con algo dañado anotado, el título dice el total y sus dos partes: nada de lo escrito queda sin verse. */
export function tituloDeRendimiento(edicion: EdicionDeLote, unidad: string): string {
  const preparo = `Preparó para ${textoDeLaTanda(edicion.preparada, unidad)} y salieron`;
  if (!esPositiva(edicion.danada)) return `${preparo} ${textoDeLaTanda(edicion.producida, unidad)}`;
  const partes = `${sinCeros(edicion.producida)} en buen estado y ${sinCeros(edicion.danada)} con daño`;
  return `${preparo} ${textoDeLaTanda(salidaTotal(edicion), unidad)}: ${partes}`;
}

/** Las ayudas de las respuestas del rendimiento cuando ya hay algo dañado anotado. */
export function ayudasDeRendimiento(edicion: EdicionDeLote, unidad: string) {
  if (!esPositiva(edicion.danada)) return {};
  const entran = textoDeLaTanda(edicion.producida, unidad);
  const normal = `Entran ${entran} a la bodega; lo dañado (${textoDeLaTanda(edicion.danada, unidad)}) va aparte.`;
  const repetidos = '¿Contó lo dañado junto con lo bueno? Toque aquí y escriba solo lo que salió bien.';
  return { ayudaNormal: normal, ayudaDeAnoteMal: salieronDeMas(edicion) ? repetidos : undefined };
}
