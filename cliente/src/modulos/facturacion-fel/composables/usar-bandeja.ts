import { computed, onUnmounted, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiSolicitudes, type Solicitud } from '../servicios/solicitudes.api';
import { GRUPOS, grupoDe } from './estado-de-solicitud';

const CADA = 5_000;

/** Mientras algo se esté resolviendo solo, se vuelve a preguntar sin parpadear. */
function refrescarSolo(datos: Ref<Solicitud[]>): void {
  const reloj = setInterval(async () => {
    if (document.hidden || !datos.value.some((una) => grupoDe(una) === 'solas')) return;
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
    [] as Solicitud[],
    'No se pudieron cargar las facturas.',
  );
  refrescarSolo(datos);
  const grupos = computed(() =>
    GRUPOS.map((grupo) => ({ ...grupo, filas: datos.value.filter((una) => grupoDe(una) === grupo.clave) })),
  );
  return { solicitudes: datos, grupos, cargando, fallo, cargar, ...usarReintento(cargar) };
}
