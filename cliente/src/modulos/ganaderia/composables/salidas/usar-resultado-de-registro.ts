import { computed, ref } from 'vue';
import { useRouter, type RouteLocationRaw } from 'vue-router';
import type { AvisoDeSalida } from '../../servicios/compras.api';

/** Lo que devuelve un registro nuevo: su id y lo que el servidor avisó (lo fiscal, lo que falta). */
export interface ResultadoDeRegistro {
  id: string;
  avisos: AvisoDeSalida[];
}

/**
 * Después de registrar, va a la ficha. Si el servidor avisó algo (la factura especial, la guía que falta, el IVA por
 * faltante), primero lo muestra en una ventana que hay que cerrar: un aviso fiscal no puede perderse en un mensaje que
 * desaparece solo.
 */
export function usarResultadoDeRegistro(destino: (id: string) => RouteLocationRaw) {
  const router = useRouter();
  const pendiente = ref<ResultadoDeRegistro | null>(null);

  async function terminar(resultado: ResultadoDeRegistro): Promise<void> {
    if (resultado.avisos.length) pendiente.value = resultado;
    else await router.push(destino(resultado.id));
  }

  async function continuar(): Promise<void> {
    const resultado = pendiente.value;
    pendiente.value = null;
    if (resultado) await router.push(destino(resultado.id));
  }

  return {
    avisos: computed(() => pendiente.value?.avisos ?? []),
    abierta: computed(() => pendiente.value !== null),
    terminar,
    continuar,
  };
}
