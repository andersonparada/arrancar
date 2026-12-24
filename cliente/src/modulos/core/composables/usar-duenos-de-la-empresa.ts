import { computed, onMounted, ref, watch } from 'vue';
import { usarSesion } from '../almacenes/sesion';
import { apiDuenos } from '../servicios/duenos.api';

/** Los dueños se ven en la ficha de la empresa activa, a quien ve los usuarios. */
export function usarDuenosDeLaEmpresa(empresaId: () => string) {
  const sesion = usarSesion();
  const duenos = ref<Awaited<ReturnType<typeof apiDuenos.deLaEmpresa>>>([]);
  const seVen = computed(() => empresaId() === sesion.empresa?.id && sesion.puede('usuarios.ver'));

  /** Es un dato de apoyo: si falla, la ficha sigue igual. */
  async function cargar(): Promise<void> {
    duenos.value = seVen.value ? await apiDuenos.deLaEmpresa().catch(() => []) : [];
  }

  onMounted(cargar);
  watch(seVen, cargar);

  return { duenos, seVen };
}
