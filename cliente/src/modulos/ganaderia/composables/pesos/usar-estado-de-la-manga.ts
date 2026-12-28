import { onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiJornadas, type Jornada } from '../../servicios/jornadas.api';
import { apiLotes } from '../../servicios/lotes.api';
import type { AnimalParaPesar } from './captura-de-manga';

export type FaseDeLaManga = 'preparando' | 'capturando' | 'terminada';

/** Los animales del lote de la jornada, para saber cuáles faltan; `null` si la manga no es de un lote. */
async function animalesDelLoteDe(jornada: Jornada): Promise<AnimalParaPesar[] | null> {
  if (!jornada.loteId) return null;
  try {
    const { animales, especie } = await apiLotes.obtener(jornada.loteId);
    return animales.map((animal) => ({ ...animal, especie }));
  } catch {
    return null;
  }
}

/** Terminar la manga: muestra el `mensaje` de lo hecho, cierra la jornada si el usuario puede y muestra el resumen. */
export function usarCierreDeManga(jornada: () => Jornada | null, mensaje: () => string, alTerminar: () => void) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviar } = usarFormulario();

  async function terminar(): Promise<void> {
    const actual = jornada();
    if (!actual) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Terminar la manga',
      mensaje: mensaje(),
      textoConfirmar: 'Terminar',
    });
    if (!confirmado) return;
    const cerrada = !sesion.puede('ganaderia.jornadas.editar') || (await enviar(() => apiJornadas.cerrar(actual.id)));
    if (cerrada) alTerminar();
  }

  return { terminar };
}

/** La jornada abierta, los animales de su lote y en qué paso va la pantalla. */
export function usarEstadoDeLaManga() {
  const router = useRouter();
  const jornada = ref<Jornada | null>(null);
  const animalesDelLote = ref<AnimalParaPesar[] | null>(null);
  const fase = ref<FaseDeLaManga>('preparando');

  async function iniciar(abierta: Jornada): Promise<void> {
    jornada.value = abierta;
    animalesDelLote.value = await animalesDelLoteDe(abierta);
    fase.value = abierta.cerrada ? 'terminada' : 'capturando';
    await router.replace({ query: { jornadaId: abierta.id } });
  }

  async function reiniciar(): Promise<void> {
    jornada.value = null;
    animalesDelLote.value = null;
    fase.value = 'preparando';
    await router.replace({ query: {} });
  }

  return { jornada, animalesDelLote, fase, iniciar, reiniciar };
}

/** La jornada abierta es de una actividad que esta pantalla no captura. */
const avisarDeOtraActividad = (): void =>
  usarAvisos().error('Esa manga es de otra actividad que no se captura en esta pantalla. Prepare una nueva.');

/**
 * Si la dirección trae una jornada (se recargó la página a medio camino), sigue donde iba. Con `acepta`, una jornada de
 * otra actividad que esta pantalla no captura se avisa en vez de retomarse.
 */
export function usarRetomaDeManga(
  iniciar: (jornada: Jornada) => Promise<void>,
  recuperar: (id: string) => Promise<void>,
  acepta: (actividad: Jornada['actividad']) => boolean = () => true,
) {
  const ruta = useRoute();

  onMounted(async () => {
    const id = ruta.query.jornadaId;
    if (typeof id !== 'string') return;
    if (!usarSesion().puede('ganaderia.jornadas.ver')) {
      usarAvisos().error(
        'Su rol no puede ver jornadas, así que no se puede retomar la manga abierta (lo ya hecho sigue guardado). Pida el permiso «Ver jornadas» o prepare una nueva.',
      );
      return;
    }
    try {
      const abierta = await apiJornadas.obtener(id);
      if (!acepta(abierta.actividad)) return avisarDeOtraActividad();
      await iniciar(abierta);
      await recuperar(id);
    } catch {
      usarAvisos().error('No se encontró la manga que estaba abierta. Prepare una nueva.');
    }
  });
}
