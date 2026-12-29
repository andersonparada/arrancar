import { computed } from 'vue';
import type { Lectura } from './captura';
import { curvaNueva, leerEnCurva, posicionDe, type Curva } from './curva';
import { distanciaEntre } from './figura';
import type { usarEsquinas } from './usar-esquinas';

type Esquinas = Pick<ReturnType<typeof usarEsquinas>, 'caminata' | 'cambiar'>;

/** Cuándo llegó la última lectura y dónde fue: no se guardan, así que tras una recarga hay corte. */
function crearRastro() {
  let anterior: number | null = null;
  let posicion: Lectura | null = null;
  return {
    olvidar: () => (anterior = null),
    reanudar: () => (anterior = Date.now()),
    donde: () => posicion,
    /** Los segundos desde la lectura anterior. */
    anotar(lectura: Lectura): number | null {
      const segundos = anterior === null ? null : (Date.now() - anterior) / 1000;
      anterior = Date.now();
      posicion = lectura;
      return segundos;
    },
  };
}

/** Lo que el operador decide sobre el lado que camina. */
function accionesDeCurva({ caminata, cambiar }: Esquinas, rastro: ReturnType<typeof crearRastro>) {
  const poner = (curva: Curva | null) => cambiar({ ...caminata.value, curva });

  function conEstado(estado: Curva['estado']): void {
    rastro.reanudar();
    if (caminata.value.curva) poner({ ...caminata.value.curva, estado });
  }

  return {
    poner,
    empezar() {
      rastro.reanudar();
      poner(curvaNueva());
    },
    quitar: () => poner(null),
    unirConRecta: () => conEstado('grabando'),
    volverAlUltimo: () => conEstado('regresando'),
  };
}

/** «Este lado es curvo»: graba la orilla mientras se camina y pregunta qué hacer con cada corte. */
export function usarCurva(esquinas: Esquinas) {
  const { caminata } = esquinas;
  const rastro = crearRastro();
  const { poner, ...acciones } = accionesDeCurva(esquinas, rastro);

  function leer(lectura: Lectura, marcando: boolean): void {
    const segundos = rastro.anotar(lectura);
    const { curva } = caminata.value;
    // Quieto marcando la esquina no se graba orilla.
    if (!curva || marcando) return;
    const nueva = leerEnCurva(curva, lectura, segundos);
    if (nueva !== curva) poner(nueva);
  }

  /** A cuántos metros está el último punto grabado (o la última esquina). */
  function distanciaAlUltimo(): number | null {
    const ultimo = caminata.value.curva?.puntos.at(-1) ?? caminata.value.esquinas.at(-1)?.posicion;
    const posicion = rastro.donde();
    return ultimo && posicion ? Math.round(distanciaEntre(ultimo, posicionDe(posicion))) : null;
  }

  return {
    ...acciones,
    leer,
    distanciaAlUltimo,
    /** Tras una pausa, la siguiente lectura cuenta como corte. */
    perderElHilo: rastro.olvidar,
    detenida: computed(() => (caminata.value.curva ?? curvaNueva()).estado !== 'grabando'),
  };
}
