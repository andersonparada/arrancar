import { computed, onMounted, ref, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiJornadas, type Jornada } from '../../servicios/jornadas.api';
import { apiLotes } from '../../servicios/lotes.api';
import {
  pendientesDeLaManga,
  resumenDeLaManga,
  textoParaTerminarLaManga,
  type AnimalParaPesar,
  type PesadaCapturada,
} from './captura-de-manga';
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
      mensaje: `${resumen()} Ya no se podrán agregar más pesos a esta manga.`,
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
      await iniciar(await apiJornadas.obtener(id));
      await recuperar(id);
    } catch {
      usarAvisos().error('No se encontró la manga que estaba abierta. Prepare una nueva.');
    }
  });
}

/** Cuántos se han pesado, el promedio y, si la manga es de un lote, los que faltan. */
function usarResumenDeManga(pesadas: Ref<PesadaCapturada[]>, animalesDelLote: Ref<AnimalParaPesar[] | null>) {
  return {
    resumen: computed(() => resumenDeLaManga(pesadas.value)),
    pendientes: computed(() =>
      animalesDelLote.value ? pendientesDeLaManga(animalesDelLote.value, pesadas.value) : null,
    ),
  };
}

/** La pantalla Manga de pesaje: preparar la jornada, pesar en serie, terminar y ver el resumen. */
export function usarManga() {
  const estado = usarEstadoDeLaManga();
  const captura = usarCapturaDeManga(estado.jornada, estado.animalesDelLote);
  usarRetomaDeManga(estado.iniciar, captura.recuperar);
  const { resumen, pendientes } = usarResumenDeManga(captura.pesadas, estado.animalesDelLote);
  const textoDeCierre = () =>
    textoParaTerminarLaManga(resumen.value, pendientes.value?.length ?? null, captura.unidad.mostrar);

  return {
    fase: estado.fase,
    jornada: estado.jornada,
    captura,
    preparacion: usarPreparacionDeManga(estado.iniciar),
    resumen,
    pendientes,
    nueva: async () => {
      captura.pesadas.value = [];
      await estado.reiniciar();
    },
    ...usarCierreDeManga(
      () => estado.jornada.value,
      textoDeCierre,
      () => (estado.fase.value = 'terminada'),
    ),
  };
}
