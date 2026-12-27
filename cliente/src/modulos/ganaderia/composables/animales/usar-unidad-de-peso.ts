import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import { pesoEscritoEnKilos, pesoParaMostrar, unidadDePesoValida } from './conversion-de-peso';

/**
 * La unidad en que la empresa quiere ver los pesos (`ganaderia.unidades.peso_para_mostrar`, libras por omisión).
 * Los pesos se guardan siempre en kilos: `mostrar` convierte para la pantalla y `enKilos` convierte lo escrito.
 */
export function usarUnidadDePeso() {
  const sesion = usarSesion();
  const unidad = computed(() => unidadDePesoValida(sesion.config('ganaderia.unidades.peso_para_mostrar', 'lb')));

  /** «992.08 lb» para un peso guardado en kilos; una raya si no hay peso. */
  function mostrar(kilos: number | string | null | undefined): string {
    if (kilos === null || kilos === undefined || kilos === '') return '—';
    return formatearCantidad(pesoParaMostrar(Number(kilos), unidad.value), unidad.value, 2);
  }

  const enKilos = (texto: string) => pesoEscritoEnKilos(texto, unidad.value);
  /** Todo lo del peso junto y ya resuelto, para la lógica pura. */
  const deLaEmpresa = computed(() => ({ unidad: unidad.value, mostrar, enKilos }));

  return { unidad, mostrar, enKilos, deLaEmpresa };
}
