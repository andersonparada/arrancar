/** Acercar y mover el plano con dos dedos, arrastrando o con los botones. */
import { ref, watch, type Ref } from 'vue';
import { acercar, mover, type Vista } from './plano-de-finca';

interface Toque {
  x: number;
  y: number;
}

const entre = (a: Toque, b: Toque) => Math.hypot(a.x - b.x, a.y - b.y);

/** Cuántos metros del plano mide un punto de la pantalla (el dibujo se ajusta sin deformarse). */
const metrosPorPixel = (vista: Vista, marco: DOMRect): number =>
  Math.max(vista.ancho / marco.width, vista.alto / marco.height);

function usarGestos(vista: Ref<Vista>, base: () => Vista) {
  const toques = new Map<number, Toque>();
  let recorrido = 0;

  function alBajar(evento: PointerEvent): void {
    toques.set(evento.pointerId, { x: evento.clientX, y: evento.clientY });
    if (toques.size === 1) recorrido = 0;
  }

  function alMover(evento: PointerEvent): void {
    const previo = toques.get(evento.pointerId);
    if (!previo) return;
    const actual = { x: evento.clientX, y: evento.clientY };
    const otro = [...toques].find(([id]) => id !== evento.pointerId)?.[1];
    toques.set(evento.pointerId, actual);
    recorrido += entre(previo, actual);
    const escala = metrosPorPixel(vista.value, (evento.currentTarget as Element).getBoundingClientRect());
    if (otro) {
      vista.value = acercar(vista.value, entre(previo, otro) / entre(actual, otro), base());
    } else {
      vista.value = mover(vista.value, (previo.x - actual.x) * escala, (previo.y - actual.y) * escala);
    }
  }

  const alSoltar = (evento: PointerEvent) => void toques.delete(evento.pointerId);
  /** Un toque que no arrastró: sirve para abrir la ficha. */
  const fueToque = () => recorrido < 8;
  return { alBajar, alMover, alSoltar, fueToque };
}

export function usarVistaDelPlano(base: () => Vista | null) {
  const vista = ref<Vista>({ minX: 0, minY: 0, ancho: 100, alto: 100 });
  const completa = (): Vista => base() ?? vista.value;
  const verTodo = () => (vista.value = { ...completa() });
  watch(base, verTodo, { immediate: true });
  const zoom = (factor: number) => (vista.value = acercar(vista.value, factor, completa()));
  return { vista, verTodo, zoom, ...usarGestos(vista, completa) };
}
