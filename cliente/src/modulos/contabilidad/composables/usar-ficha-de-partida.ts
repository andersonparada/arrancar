import { computed, onMounted, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiPartidas, type Partida } from '../servicios/partidas.api';
import { accionesDePartida } from './estado-de-partida';

/** Trae la partida de la ficha y qué acciones se le ofrecen a quien la mira. */
export function usarFichaDePartida(partidaId: string) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const partida = ref<Partida | null>(null);
  const cargando = ref(true);

  async function cargar(id: string = partidaId): Promise<void> {
    try {
      partida.value = await apiPartidas.obtener(id);
    } catch (error) {
      partida.value = null;
      avisos.error(error instanceof Error ? error.message : 'No se pudo traer la partida.');
    } finally {
      cargando.value = false;
    }
  }
  onMounted(() => cargar());

  const requiereAprobacion = sesion.config('contabilidad.partidas.requieren_aprobacion', false);
  const acciones = computed(() =>
    partida.value ? accionesDePartida(partida.value, { puede: sesion.puede, requiereAprobacion }) : null,
  );
  return { partida, cargando, acciones, cargar };
}
