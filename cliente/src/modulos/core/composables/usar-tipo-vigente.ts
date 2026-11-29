import { ref, watch, type Ref } from 'vue';
import { apiTiposDeCambio } from '../servicios/tipos-de-cambio.api';
import { MONEDA_BASE } from '../utilidades/opciones-de-moneda';
import type { TipoVigenteDeLaOperacion } from '../utilidades/tipo-de-la-operacion';

/** Quetzales no necesitan tipo; tampoco una fecha a medio escribir. */
const necesitaTipo = (moneda: string, fecha: string): boolean =>
  !!moneda && moneda !== MONEDA_BASE && /^\d{4}-\d{2}-\d{2}$/.test(fecha);

const mensajeDe = (fallo: unknown): string =>
  fallo instanceof Error ? fallo.message : 'No se pudo consultar el tipo de cambio. Intenta de nuevo.';

/**
 * El tipo de cambio que rige para una moneda en una fecha, que se vuelve a pedir al cambiar cualquiera de las dos.
 * Una respuesta que llega tarde (porque ya se cambió de moneda o fecha) se descarta.
 */
export function usarTipoVigente(moneda: Ref<string>, fecha: Ref<string>) {
  const tipo = ref<TipoVigenteDeLaOperacion | null>(null);
  const cargando = ref(false);
  const error = ref('');
  let consulta = 0;

  async function consultar(): Promise<void> {
    const numero = ++consulta;
    const vigente = (): boolean => numero === consulta;
    [tipo.value, error.value, cargando.value] = [null, '', necesitaTipo(moneda.value, fecha.value)];
    if (!cargando.value) return;
    try {
      const respuesta = await apiTiposDeCambio.vigente(moneda.value, fecha.value);
      if (vigente()) tipo.value = respuesta;
    } catch (fallo) {
      if (vigente()) error.value = mensajeDe(fallo);
    } finally {
      if (vigente()) cargando.value = false;
    }
  }

  watch([moneda, fecha], consultar, { immediate: true });
  return { tipo, cargando, error, consultar };
}
