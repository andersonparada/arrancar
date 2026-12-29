import { computed, onUnmounted, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiSolicitudes, type ListaDeSolicitudes, type Solicitud } from '../servicios/solicitudes.api';
import { GRUPOS, grupoDe } from './estado-de-solicitud';

const CADA = 5_000;

/** Mientras algo se esté resolviendo solo, se vuelve a preguntar sin parpadear. */
function refrescarSolo(datos: Ref<ListaDeSolicitudes>): void {
  const reloj = setInterval(async () => {
    if (document.hidden || !datos.value.solicitudes.some((una) => grupoDe(una) === 'solas')) return;
    datos.value = await apiSolicitudes.listar().catch(() => datos.value);
  }, CADA);
  onUnmounted(() => clearInterval(reloj));
}

function usarReintento(cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const reintentando = ref<string | null>(null);

  async function reintentar(una: Solicitud): Promise<void> {
    reintentando.value = una.id;
    try {
      await apiSolicitudes.reintentar(una.id);
      avisos.exito('Se volverá a intentar ahora.');
      await cargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo volver a intentar.');
    } finally {
      reintentando.value = null;
    }
  }

  return { reintentando, reintentar };
}

export function usarBandeja() {
  const { datos, cargando, fallo, cargar } = usarCarga(
    () => apiSolicitudes.listar(),
    { solicitudes: [], hayMasTerminadas: false } as ListaDeSolicitudes,
    'No se pudieron cargar las facturas.',
  );
  refrescarSolo(datos);
  const solicitudes = computed(() => datos.value.solicitudes);
  const hayMasTerminadas = computed(() => datos.value.hayMasTerminadas);
  const grupos = computed(() =>
    GRUPOS.map((grupo) => ({ ...grupo, filas: solicitudes.value.filter((una) => grupoDe(una) === grupo.clave) })),
  );
  return { solicitudes, hayMasTerminadas, grupos, cargando, fallo, cargar, ...usarReintento(cargar) };
}
