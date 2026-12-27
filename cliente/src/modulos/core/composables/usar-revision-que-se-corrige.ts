import { computed, watch, type Ref } from 'vue';
import { sinAviso } from './usar-formulario';

type Errores = Record<string, string>;

const iguales = (a: Errores, b: Errores): boolean =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([campo, texto]) => b[campo] === texto);

/** De lo que se ve, lo que dijo la revisión local se actualiza o se quita; lo del servidor se deja. */
function alDia(vistos: Errores, dichos: Errores, ahora: Errores): Errores {
  return Object.fromEntries(
    Object.entries(vistos).flatMap(([campo, texto]) => {
      if (dichos[campo] !== texto) return [[campo, texto]];
      return ahora[campo] ? [[campo, ahora[campo]]] : [];
    }),
  );
}

/**
 * Los errores que se revisan antes de enviar dejan de verse en cuanto se corrige lo que los causó, sin volver a pulsar.
 * Devuelve la revisión: pone los errores y dice si se puede seguir.
 */
export function usarRevisionQueSeCorrige(errores: Ref<Errores>, revisar: () => Errores): () => boolean {
  let dichos: Errores = {};
  watch(computed(revisar), (ahora) => {
    const siguientes = alDia(errores.value, dichos, ahora);
    if (iguales(siguientes, errores.value)) return;
    dichos = ahora;
    errores.value = sinAviso(siguientes);
  });
  return () => {
    dichos = revisar();
    errores.value = dichos;
    return Object.keys(dichos).length === 0;
  };
}

/** Lo mismo para la revisión de una sola frase («Elija el ciclo.»), que se muestra como error general. */
export function usarFaltaQueSeCorrige(errores: Ref<Errores>, falta: () => string | null): () => boolean {
  return usarRevisionQueSeCorrige(errores, (): Errores => {
    const mensaje = falta();
    return mensaje ? { general: mensaje } : {};
  });
}
