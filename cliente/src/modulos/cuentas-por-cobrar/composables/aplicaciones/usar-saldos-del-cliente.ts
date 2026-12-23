import { ref, watch, type Ref } from 'vue';
import { apiAplicaciones } from '../../servicios/aplicaciones.api';
import type { AplicacionDeNota, SaldosDelCliente } from '../../servicios/tipos-de-aplicaciones';

const mensajeDe = (error: unknown, respaldo: string): string => (error instanceof Error ? error.message : respaldo);

interface Lectura<T> {
  vacio: T;
  leer: (id: string) => Promise<T>;
  respaldo: string;
}

/**
 * Trae algo que depende de un id (el cliente, la nota): al cambiar el id lo vuelve a traer, solo vale la respuesta de la
 * última petición y `fallo` dice por qué no se pudo.
 */
export function usarLecturaPorId<T>(id: Ref<string | null>, { vacio, leer, respaldo }: Lectura<T>) {
  const datos = ref(vacio) as Ref<T>;
  const cargando = ref(false);
  const fallo = ref<string | null>(null);
  let ultima = 0;
  async function cargar(limpiar = false): Promise<void> {
    const peticion = ++ultima;
    const actual = id.value;
    fallo.value = null;
    if (limpiar) datos.value = vacio;
    cargando.value = actual !== null;
    if (!actual) return;
    try {
      const respuesta = await leer(actual);
      if (peticion === ultima) datos.value = respuesta;
    } catch (error) {
      if (peticion === ultima) [datos.value, fallo.value] = [vacio, mensajeDe(error, respaldo)];
    } finally {
      if (peticion === ultima) cargando.value = false;
    }
  }
  watch(id, () => cargar(true), { immediate: true });
  return { datos, cargando, fallo, recargar: () => cargar() };
}

/** Las notas con saldo libre y las facturas con saldo del cliente elegido. */
export function usarSaldosDelCliente(clienteId: Ref<string | null>) {
  return usarLecturaPorId<SaldosDelCliente | null>(clienteId, {
    vacio: null,
    leer: (id) => apiAplicaciones.saldos(id),
    respaldo: 'No se pudo traer lo que debe el cliente.',
  });
}

/** Lo que la nota elegida ya rebajó de facturas (aplicaciones vigentes). */
export function usarAplicacionesDeLaNota(notaId: Ref<string | null>) {
  return usarLecturaPorId<AplicacionDeNota[]>(notaId, {
    vacio: [],
    leer: (id) => apiAplicaciones.aplicacionesDe(id),
    respaldo: 'No se pudo traer lo que ya rebajó esta nota.',
  });
}
