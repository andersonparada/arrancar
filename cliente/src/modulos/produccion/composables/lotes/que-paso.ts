import { esMayor, sinCeros } from '../cantidades';
import { conCantidad, propuestaDe, type EdicionDeLote, type FilaDeLote, type Respuesta } from './edicion-de-lote';

/** Lo que el servidor dice que se aparta de la receta y falta explicar. */
export interface DiferenciasPorExplicar {
  ingredientes: { renglonId: string; nombre: string }[];
  rendimiento: boolean;
}

export type Contestacion = 'normal' | 'perdio' | 'anote_mal';

/** Lee los detalles del error `falta_explicar_la_diferencia`; `null` si no tienen esa forma. */
export function diferenciasDe(detalles: unknown): DiferenciasPorExplicar | null {
  const { ingredientes, rendimiento } = (detalles ?? {}) as Partial<DiferenciasPorExplicar>;
  if (!Array.isArray(ingredientes)) return null;
  return { ingredientes, rendimiento: rendimiento === true };
}

/** «Se echó a perder o se dañó» solo tiene sentido si se sacó más de lo normal. */
export const sacoMas = (fila: FilaDeLote): boolean => esMayor(fila.cantidad || '0', propuestaDe(fila));

export const salieronMenos = ({ producida, preparada }: EdicionDeLote): boolean =>
  esMayor(preparada || '0', producida || '0');

export function contestarIngrediente(fila: FilaDeLote, contestacion: Contestacion): FilaDeLote {
  if (contestacion === 'anote_mal') return conCantidad(fila, propuestaDe(fila));
  return { ...fila, respuesta: contestacion as Respuesta };
}

/** Con «Anoté mal» lo que salió queda vacío, para escribirlo de nuevo. */
export function contestarRendimiento(edicion: EdicionDeLote, contestacion: Contestacion): EdicionDeLote {
  if (contestacion === 'anote_mal') return { ...edicion, producida: '', respuestaDelRendimiento: null };
  return { ...edicion, respuestaDelRendimiento: contestacion };
}

/** Quedan preguntas sin contestar, o contestadas «se perdió» sin decir cuánto. */
export function preguntasPendientes(edicion: EdicionDeLote, por: DiferenciasPorExplicar): boolean {
  const deFilas = por.ingredientes.some(({ renglonId }) => {
    const fila = edicion.filas.find((f) => f.renglonId === renglonId);
    if (!fila) return false;
    return fila.respuesta === null || (fila.respuesta === 'perdio' && !esMayor(fila.perdida || '0', '0'));
  });
  const { respuestaDelRendimiento: respuesta, danada } = edicion;
  const delRendimiento =
    por.rendimiento && (respuesta === null || (respuesta === 'perdio' && !esMayor(danada || '0', '0')));
  return deFilas || delRendimiento;
}

export const textoDeLaTanda = (cantidad: string, unidad: string): string => `${sinCeros(cantidad || '0')} ${unidad}`;
