import { onBeforeUnmount, watch } from 'vue';

const CADA_MS = 3_000;
const INTENTOS = 10;

/**
 * Con la factura, la anulación o la nota pedidas, vuelve a preguntar un rato para que la ficha cambie sola; después
 * queda el botón «Actualizar».
 */
export function usarEsperaDeLaAnulacion(esperando: () => boolean, actualizar: () => Promise<void>): void {
  let reloj: ReturnType<typeof setInterval> | undefined;
  const parar = () => clearInterval(reloj);

  function preguntar(): void {
    let quedan = INTENTOS;
    reloj = setInterval(() => {
      if (--quedan <= 0) parar();
      void actualizar();
    }, CADA_MS);
  }

  watch(
    esperando,
    (si) => {
      parar();
      if (si) preguntar();
    },
    { immediate: true },
  );
  onBeforeUnmount(parar);
}
