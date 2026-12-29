import { onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiSolicitudes, type AvisoDeFacturas } from '../servicios/solicitudes.api';

const CADA = 60_000;

/** Se pregunta al entrar, al cambiar de pantalla y cada minuto. Si falla, no se avisa de nada: no es su pantalla. */
export function usarAvisoDeFacturas() {
  const sesion = usarSesion();
  const ruta = useRoute();
  const aviso = ref<AvisoDeFacturas | null>(null);
  let reloj: ReturnType<typeof setInterval> | undefined;

  async function mirar(): Promise<void> {
    const respuesta = await apiSolicitudes.aviso().catch(() => ({ aviso: null }));
    aviso.value = respuesta.aviso;
  }

  watch([() => ruta.path, () => sesion.empresa?.id], () => void mirar());
  onMounted(() => {
    void mirar();
    reloj = setInterval(() => void mirar(), CADA);
  });
  onUnmounted(() => clearInterval(reloj));
  return { aviso };
}
