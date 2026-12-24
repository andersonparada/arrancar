import { onBeforeUnmount, onMounted, type Ref } from 'vue';

const AIRE = 8;

/**
 * La barra fija y el encabezado tapan parte de la pantalla. Con `scroll-padding` lo que recibe el foco o se trae a la
 * vista queda entre los dos.
 */
export function usarEspacioDeLaBarra(barra: Ref<HTMLElement | null>): void {
  let observador: ResizeObserver | undefined;
  const raiz = () => document.documentElement.style;
  onMounted(() => {
    if (!barra.value || typeof ResizeObserver === 'undefined') return;
    observador = new ResizeObserver(() => {
      const encabezado = document.querySelector<HTMLElement>('header')?.offsetHeight ?? 0;
      raiz().scrollPaddingTop = `${encabezado + AIRE}px`;
      raiz().scrollPaddingBottom = `${(barra.value?.offsetHeight ?? 0) + AIRE}px`;
    });
    observador.observe(barra.value);
  });
  onBeforeUnmount(() => {
    observador?.disconnect();
    raiz().scrollPaddingTop = '';
    raiz().scrollPaddingBottom = '';
  });
}
