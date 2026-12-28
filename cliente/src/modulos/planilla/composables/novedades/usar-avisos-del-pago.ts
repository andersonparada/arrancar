import { computed, ref, watch, type Ref } from 'vue';
import { apiNovedades, type PagoPorRevisar } from '../../servicios/novedades.api';
import type { AvisoDelPeriodo } from './periodo-de-prestacion';

/** Lo que espera a que se termine de escribir antes de preguntar. */
const ESPERA_EN_MILISEGUNDOS = 400;

type AvisoEnPantalla = Pick<AvisoDelPeriodo, 'texto'> & { codigo: string };

interface Pedido {
  planillaId: string;
  datos: PagoPorRevisar;
}

/** Los avisos del servidor; `null` si no responde: es una ayuda y registrar no cambia. */
async function preguntar({ planillaId, datos }: Pedido): Promise<AvisoEnPantalla[] | null> {
  try {
    const avisos = await apiNovedades.avisosDelPago(planillaId, datos);
    return avisos.map(({ codigo, mensaje }) => ({ codigo, texto: mensaje }));
  } catch {
    return null;
  }
}

/**
 * Los avisos del pago que se está escribiendo. Mientras faltan datos (o el servidor no responde) quedan los del período,
 * que se saben sin preguntar; con los datos completos se piden al servidor, que además dice si se pasa de lo que
 * corresponde. Solo vale la respuesta de lo último escrito.
 */
export function usarAvisosDelPago(pago: () => Pedido | null, delPeriodo: Ref<AvisoDelPeriodo[]>) {
  const delServidor = ref<AvisoEnPantalla[] | null>(null);
  let espera: ReturnType<typeof setTimeout> | undefined;
  let turno = 0;
  watch(
    () => JSON.stringify(pago()),
    () => {
      clearTimeout(espera);
      delServidor.value = null;
      const mio = ++turno;
      const pedido = pago();
      if (!pedido) return;
      espera = setTimeout(async () => {
        const avisos = await preguntar(pedido);
        if (mio === turno) delServidor.value = avisos;
      }, ESPERA_EN_MILISEGUNDOS);
    },
  );
  return computed<AvisoEnPantalla[]>(() => delServidor.value ?? delPeriodo.value);
}
