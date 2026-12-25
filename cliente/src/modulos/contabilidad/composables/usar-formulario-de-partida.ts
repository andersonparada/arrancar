import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiPartidas, type Partida } from '../servicios/partidas.api';
import { cuadra, formularioDePartida, hoyEnTexto, lineaQueCuadra, totalesDe } from './edicion-de-partida';
import { partidaDesdeLaDireccion } from './partida-desde-la-direccion';
import { usarCatalogosDePartida } from './usar-catalogos-de-partida';
import { usarGuardadoDePartida } from './usar-guardado-de-partida';

/** Trae el borrador a editar; si ya no es borrador, abre su ficha para consulta. */
function usarBorrador(partidaId: string | null) {
  const router = useRouter();
  const avisos = usarAvisos();
  const borrador = ref<Partida | null>(null);
  const cargando = ref(partidaId !== null);
  const fallo = ref(false);

  async function traer(id: string): Promise<void> {
    try {
      const partida = await apiPartidas.obtener(id);
      if (partida.estado === 'borrador') borrador.value = partida;
      else {
        avisos.error('Solo se puede editar un borrador. La partida se abrió para consulta.');
        await router.replace({ name: 'contabilidad.partidas.ficha', params: { partidaId: id } });
      }
    } catch (error) {
      fallo.value = true;
      avisos.error(error instanceof Error ? error.message : 'No se pudo traer la partida.');
    } finally {
      cargando.value = false;
    }
  }
  onMounted(() => partidaId && traer(partidaId));
  return { borrador, cargando, fallo };
}

/** Alta de una partida o edición de su borrador, con las tres salidas: guardar, enviar a aprobar o contabilizar. */
export function usarFormularioDePartida(partidaId: string | null) {
  const formulario = ref(partidaDesdeLaDireccion(hoyEnTexto(), partidaId ? {} : useRoute().query));
  const { borrador, cargando, fallo } = usarBorrador(partidaId);
  const catalogos = usarCatalogosDePartida(computed(() => borrador.value?.lineas ?? []));
  const guardado = usarGuardadoDePartida(partidaId, formulario);
  const totales = computed(() => totalesDe(formulario.value.lineas));

  watch(borrador, (partida) => partida && (formulario.value = formularioDePartida(partida)));
  const agregarLinea = (): void => void formulario.value.lineas.push(lineaQueCuadra(formulario.value.lineas));
  const quitarLinea = (clave: string): void => {
    formulario.value.lineas = formulario.value.lineas.filter((linea) => linea.clave !== clave);
  };

  return {
    ...catalogos,
    ...guardado,
    formulario,
    cargando,
    fallo,
    totales,
    cuadrada: computed(() => cuadra(totales.value)),
    agregarLinea,
    quitarLinea,
  };
}
