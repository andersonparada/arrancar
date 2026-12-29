import { shallowRef } from 'vue';
import { pasosDe, type CatalogoConOpciones, type PasoDeOpciones, type Preparado } from './opciones-de-venta';

export interface PreguntaDeOpciones {
  titulo: string;
  pasos: PasoDeOpciones[];
  /** Lo de la vez anterior, para repetirlo. */
  anterior?: Preparado | undefined;
  alConfirmar: (preparado: Preparado) => void;
}

interface Pedido {
  cantidad?: number;
  anterior?: Preparado | undefined;
  alConfirmar: (preparado: Preparado) => void;
}

/** Pregunta lo de un producto; `false` si no hay nada que preguntar. */
export type Preguntar = (productoId: string, pedido: Pedido) => boolean;

/** La hoja de «Elija 3 bolas» y «Quitar»: qué se está preguntando y qué se hace con la respuesta. */
export function usarPreguntaDeOpciones(catalogo: () => CatalogoConOpciones) {
  const pregunta = shallowRef<PreguntaDeOpciones | null>(null);

  const preguntar: Preguntar = (productoId, { cantidad = 1, anterior, alConfirmar }) => {
    const pasos = pasosDe(catalogo(), productoId, cantidad);
    if (pasos.length === 0) return false;
    const titulo = catalogo().productos.find((p) => p.id === productoId)?.nombre ?? 'Elegir';
    pregunta.value = { titulo, pasos, anterior, alConfirmar };
    return true;
  };

  return {
    pregunta,
    preguntar,
    confirmar(preparado: Preparado): void {
      pregunta.value?.alConfirmar(preparado);
      pregunta.value = null;
    },
    cancelar: () => (pregunta.value = null),
  };
}
