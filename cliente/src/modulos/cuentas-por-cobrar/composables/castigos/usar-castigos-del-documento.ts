import { ref, watch } from 'vue';
import { apiCastigos } from '../../servicios/castigos.api';
import type { Castigo } from '../../servicios/tipos-de-castigos';
import type { DocumentoPorCobrar } from '../../servicios/tipos';
import { usarCastigar } from './usar-castigar';
import { usarPermisosDeCastigos } from './usar-permisos-de-castigos';

/** Los castigos de una factura y la ventana para castigar lo que todavía debe. Sin permiso de ver, la lista va vacía. */
export function usarCastigosDelDocumento(ficha: () => DocumentoPorCobrar | null, alTerminar: () => Promise<unknown>) {
  const permisos = usarPermisosDeCastigos();
  const castigos = ref<Castigo[]>([]);
  async function cargar(): Promise<void> {
    const documento = ficha();
    if (documento?.clase !== 'cargo' || !permisos.ver.value) {
      castigos.value = [];
      return;
    }
    const pagina = await apiCastigos.listar({ cargoId: documento.id, pagina: 1, limite: 200 }).catch(() => null);
    castigos.value = pagina?.filas ?? [];
  }
  watch(() => [ficha()?.id, ficha()?.saldo], cargar, { immediate: true });
  const castigar = usarCastigar(async () => {
    await alTerminar();
    await cargar();
  });
  return { castigos, permisos, castigar };
}

export type CastigosDelDocumento = ReturnType<typeof usarCastigosDelDocumento>;
