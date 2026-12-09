import { computed, onMounted, ref, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiJornadas, type ActividadDeJornada, type Jornada } from '../../servicios/jornadas.api';
import { apiLotes } from '../../servicios/lotes.api';
import { esActividadDeManga } from '../reproduccion/actividades-de-manga';
import { textosDeLaManga } from '../reproduccion/captura-de-actividad';
import { pendientesSegunActividad } from '../reproduccion/pendientes-de-la-manga';
import { usarCapturaDeActividad } from '../reproduccion/usar-captura-de-actividad';
import type { HechoDeLaManga } from '../reproduccion/usar-hechos-de-la-manga';
import { resumenDeLaManga, type AnimalParaPesar, type PesadaCapturada } from './captura-de-manga';
import { usarCapturaDeManga } from './usar-captura-de-manga';
import { usarPreparacionDeManga } from './usar-preparacion-de-manga';

export type FaseDeLaManga = 'preparando' | 'capturando' | 'terminada';

/** Los animales del lote de la jornada, para saber cuáles faltan; `null` si la manga no es de un lote. */
async function animalesDelLoteDe(jornada: Jornada): Promise<AnimalParaPesar[] | null> {
  if (!jornada.loteId) return null;
  try {
    return (await apiLotes.obtener(jornada.loteId)).animales;
  } catch {
    return null;
  }
}

/** Terminar la manga: dice cuántos se pesaron, cierra la jornada si el usuario puede y muestra el resumen. */
function usarCierreDeManga(jornada: () => Jornada | null, resumen: () => string, alTerminar: () => void) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviar } = usarFormulario();

  async function terminar(): Promise<void> {
    const actual = jornada();
    if (!actual) return;
    const confirmado = await avisos.confirmar({
      titulo: 'Terminar la manga',
      mensaje: `${resumen()} Ya no se podrán agregar más registros a esta manga.`,
      textoConfirmar: 'Terminar',
    });
    if (!confirmado) return;
    const cerrada = !sesion.puede('ganaderia.jornadas.editar') || (await enviar(() => apiJornadas.cerrar(actual.id)));
    if (cerrada) alTerminar();
  }

  return { terminar };
}

/** La jornada abierta, los animales de su lote y en qué paso va la pantalla. */
function usarEstadoDeLaManga() {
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

/** La jornada abierta es de una actividad que esta pantalla aún no captura (por ejemplo, la sanidad). */
const avisarDeOtraActividad = (): void =>
  usarAvisos().error('Esa manga es de otra actividad que todavía no se captura aquí. Prepare una nueva.');

/** Si la dirección trae una jornada (se recargó la página a medio camino), sigue donde iba. */
function usarRetomaDeManga(iniciar: (jornada: Jornada) => Promise<void>, recuperar: (id: string) => Promise<void>) {
  const ruta = useRoute();

  onMounted(async () => {
    const id = ruta.query.jornadaId;
    if (typeof id !== 'string') return;
    if (!usarSesion().puede('ganaderia.jornadas.ver')) {
      usarAvisos().error(
        'Su rol no puede ver jornadas, así que no se puede retomar la manga abierta (lo pesado sigue guardado). Pida el permiso «Ver jornadas» o prepare una nueva.',
      );
      return;
    }
    try {
      const abierta = await apiJornadas.obtener(id);
      if (!esActividadDeManga(abierta.actividad)) return avisarDeOtraActividad();
      await iniciar(abierta);
      await recuperar(id);
    } catch {
      usarAvisos().error('No se encontró la manga que estaba abierta. Prepare una nueva.');
    }
  });
}

/** Lo ya registrado en la manga actual (pesadas o los registros de la actividad), para contar y saber quién falta. */
function usarHechasDeLaManga(
  captura: { pesadas: Ref<PesadaCapturada[]> },
  serie: { hechos: Ref<HechoDeLaManga[]> },
  actividad: Ref<ActividadDeJornada>,
) {
  return computed<{ animalId: string }[]>(() =>
    actividad.value === 'pesaje' ? captura.pesadas.value : serie.hechos.value,
  );
}

/** Los animales del lote a los que les toca la actividad y no tienen registro en la manga; `null` si la manga no es de un lote. */
function usarPendientesDeLaManga(
  animalesDelLote: Ref<AnimalParaPesar[] | null>,
  hechas: Ref<{ animalId: string }[]>,
  actividad: Ref<ActividadDeJornada>,
) {
  return computed(() =>
    animalesDelLote.value ? pendientesSegunActividad(animalesDelLote.value, actividad.value, hechas.value) : null,
  );
}

/** El resumen de la manga actual: cuántos registros, el promedio (solo al pesar) y, con lote, los que faltan. */
function usarResumenDeManga(
  captura: { pesadas: Ref<PesadaCapturada[]>; mostrar: (kilos: number) => string },
  serie: { hechos: Ref<HechoDeLaManga[]> },
  contexto: { jornada: Ref<Jornada | null>; animalesDelLote: Ref<AnimalParaPesar[] | null> },
) {
  const actividad = computed(() => contexto.jornada.value?.actividad ?? 'pesaje');
  const hechas = usarHechasDeLaManga(captura, serie, actividad);
  const pesaje = computed(() => resumenDeLaManga(captura.pesadas.value));
  const pendientes = usarPendientesDeLaManga(contexto.animalesDelLote, hechas, actividad);
  const entrada = () => ({
    actividad: actividad.value,
    cantidad: hechas.value.length,
    pesaje: pesaje.value,
    faltan: pendientes.value?.length ?? null,
  });
  const textos = computed(() => textosDeLaManga(entrada(), captura.mostrar));
  return {
    resumen: pesaje,
    pendientes,
    textoDelResumen: computed(() => textos.value.cierre),
    textoFinal: computed(() => textos.value.final),
  };
}

/** Las dos capturas (pesar, y las demás actividades), la retoma tras recargar y el resumen de la manga. */
function usarCapturasDeLaManga(estado: ReturnType<typeof usarEstadoDeLaManga>) {
  const captura = usarCapturaDeManga(estado.jornada, estado.animalesDelLote);
  const serie = usarCapturaDeActividad(estado.jornada, estado.animalesDelLote);
  const recuperar = (id: string): Promise<void> =>
    estado.jornada.value?.actividad === 'pesaje' ? captura.recuperar(id) : serie.recuperar(id);
  usarRetomaDeManga(estado.iniciar, recuperar);
  const resumen = usarResumenDeManga({ pesadas: captura.pesadas, mostrar: captura.unidad.mostrar }, serie, estado);
  return { captura, serie, resumen };
}

/** La pantalla Manga: preparar la jornada de la actividad, capturar animal por animal, terminar y ver el resumen. */
export function usarManga() {
  const estado = usarEstadoDeLaManga();
  const { captura, serie, resumen } = usarCapturasDeLaManga(estado);

  return {
    fase: estado.fase,
    jornada: estado.jornada,
    captura,
    serie,
    preparacion: usarPreparacionDeManga(estado.iniciar),
    ...resumen,
    nueva: async () => {
      captura.pesadas.value = [];
      serie.limpiarHechos();
      await estado.reiniciar();
    },
    ...usarCierreDeManga(
      () => estado.jornada.value,
      () => resumen.textoDelResumen.value,
      () => (estado.fase.value = 'terminada'),
    ),
  };
}
