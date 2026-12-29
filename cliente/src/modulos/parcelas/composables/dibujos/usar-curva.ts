import { computed, shallowRef } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { PRECISION_MAXIMA_M, type Lectura } from './captura';
import { curvaNueva, esCorte, leerEnCurva, posicionDe, type Curva, type PasoDeLectura } from './curva';
import { distanciaEntre } from './figura';
import type { usarEsquinas } from './usar-esquinas';

type Esquinas = Pick<ReturnType<typeof usarEsquinas>, 'caminata' | 'cambiar'>;
type Rastro = ReturnType<typeof crearRastro>;
type PasoMarcando = PasoDeLectura & { marcando: boolean };

/** Más lejos que esto del último punto, «Ya estoy ahí» se confirma. */
export const LEJOS_DEL_ULTIMO_M = 15;

/**
 * Cuándo llegó la última lectura utilizable y dónde fue: no se guardan, así que tras una recarga hay corte. Las de más
 * de 30 m no reinician el reloj: un rato de señal inservible también es un corte.
 */
function crearRastro() {
  let anterior: number | null = null;
  const posicion = shallowRef<Lectura | null>(null);
  const segundos = (): number | null => (anterior === null ? null : (Date.now() - anterior) / 1000);
  return {
    segundos,
    olvidar: () => (anterior = null),
    reanudar: () => (anterior = Date.now()),
    donde: () => posicion.value,
    /** Los segundos desde la lectura utilizable anterior. */
    anotar(lectura: Lectura): number | null {
      const transcurridos = segundos();
      anterior = Date.now();
      posicion.value = lectura;
      return transcurridos;
    },
  };
}

/** Lo que el operador decide sobre el lado que camina. */
function accionesDeCurva({ caminata, cambiar }: Esquinas, rastro: Rastro) {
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

/** Volver a grabar estando lejos une con una recta: se pregunta antes. */
function preguntaDeRegreso(distancia: () => number | null, unir: () => void) {
  const avisos = usarAvisos();
  return async (): Promise<void> => {
    const metros = distancia();
    const lejos = metros !== null && metros > LEJOS_DEL_ULTIMO_M;
    const pregunta = {
      titulo: 'Todavía está lejos',
      mensaje: `Está a unos ${metros} m del último punto grabado: esa parte quedará unida con una línea recta.`,
      textoConfirmar: 'Unir con recta',
      textoCancelar: 'Seguir regresando',
    };
    if (!lejos || (await avisos.confirmar(pregunta))) unir();
  };
}

/** Lo que pasa con la orilla al llegar una lectura o al querer marcar la esquina. */
function seguimientoDeCurva({ caminata }: Esquinas, rastro: Rastro, poner: (curva: Curva) => void) {
  /** Devuelve `true` si hubo corte mientras se marcaba: esa esquina no sirve hasta decidir cómo sigue el lado. */
  function leer(lectura: Lectura, marcando: boolean): boolean {
    // Una lectura inservible no reinicia el reloj.
    if (lectura.precisionM > PRECISION_MAXIMA_M) return false;
    const segundos = rastro.anotar(lectura);
    const { curva, esquinas } = caminata.value;
    return !!curva && anotar(curva, lectura, { segundos, salida: esquinas.at(-1)?.posicion, marcando });
  }

  function anotar(curva: Curva, lectura: Lectura, { marcando, ...paso }: PasoMarcando): boolean {
    const nueva = leerEnCurva(curva, lectura, paso);
    const corte = nueva.estado === 'cortada' && curva.estado !== 'cortada';
    // Quieto marcando la esquina no se graba orilla, pero un corte no se pasa por alto.
    if (nueva !== curva && (corte || !marcando)) poner(nueva);
    return corte && marcando;
  }

  /** Antes de marcar: con la última lectura vieja el lado ya está cortado, aunque no haya llegado otra. */
  function cortarSiNoHayLecturas(): boolean {
    const { curva } = caminata.value;
    if (curva?.estado !== 'grabando' || !esCorte(rastro.segundos())) return false;
    poner({ ...curva, estado: 'cortada' });
    return true;
  }

  return { leer, cortarSiNoHayLecturas };
}

/** «Este lado es curvo»: graba la orilla mientras se camina y pregunta qué hacer con cada corte. */
export function usarCurva(esquinas: Esquinas) {
  const { caminata } = esquinas;
  const rastro = crearRastro();
  const { poner, ...acciones } = accionesDeCurva(esquinas, rastro);

  /** A cuántos metros está el último punto grabado (o la última esquina). */
  function distanciaAlUltimo(): number | null {
    const ultimo = caminata.value.curva?.puntos.at(-1) ?? caminata.value.esquinas.at(-1)?.posicion;
    const posicion = rastro.donde();
    return ultimo && posicion ? Math.round(distanciaEntre(ultimo, posicionDe(posicion))) : null;
  }

  return {
    ...{ ...acciones, ...seguimientoDeCurva(esquinas, rastro, poner), distanciaAlUltimo },
    yaEstoyAhi: preguntaDeRegreso(distanciaAlUltimo, acciones.unirConRecta),
    /** Tras una pausa, la siguiente lectura cuenta como corte. */
    perderElHilo: rastro.olvidar,
    detenida: computed(() => (caminata.value.curva ?? curvaNueva()).estado !== 'grabando'),
  };
}
