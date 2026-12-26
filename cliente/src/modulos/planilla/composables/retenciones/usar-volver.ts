import { useRouter } from 'vue-router';

/** La ruta de la que se vino dentro de la aplicación; nulo al abrir la ficha directamente. */
export function usarRutaAnterior(): string | null {
  const anterior = useRouter().options.history.state.back;
  return typeof anterior === 'string' ? anterior : null;
}
