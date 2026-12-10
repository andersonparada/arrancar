import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiJornadas, type ActividadDeJornada, type Jornada } from '../../servicios/jornadas.api';
import { apiLotes, type Lote } from '../../servicios/lotes.api';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import {
  datosDeJornadaDePesaje,
  type EdicionDeManga,
  edicionDeMangaNueva,
  lotesDeLaFinca,
  opcionesDeLotesDeManga,
  queFaltaParaAbrirManga,
  queFaltaParaBuscarAnimales,
} from './edicion-de-manga';

/** Los lotes abiertos que se pueden elegir; solo se piden si el usuario puede ver lotes. */
function usarLotesAbiertos() {
  const sesion = usarSesion();
  const lotes = ref<Lote[]>([]);

  onMounted(async () => {
    if (!sesion.puede('ganaderia.lotes.ver')) return;
    try {
      lotes.value = await apiLotes.listar({ estado: 'abierto' });
    } catch (error) {
      usarAvisos().error(error instanceof Error ? error.message : 'No se pudieron cargar los lotes.');
    }
  });

  return lotes;
}

/** Con una sola finca queda elegida; al elegir un lote queda elegida su finca; al cambiar de finca se quita el lote. */
function usarElecciones(edicion: Ref<EdicionDeManga>, fincas: Ref<OpcionDeRegistro[]>, lotes: Ref<Lote[]>) {
  const loteElegido = () => lotes.value.find((candidato) => candidato.id === edicion.value.loteId);

  watch(fincas, (opciones) => {
    const unicas = opciones.filter((opcion) => opcion.valor !== null);
    if (unicas.length === 1 && !edicion.value.localidadId) edicion.value.localidadId = unicas[0]?.valor ?? null;
  });
  watch(
    () => edicion.value.loteId,
    () => {
      const lote = loteElegido();
      if (lote) edicion.value.localidadId = lote.localidadId;
    },
  );
  watch(
    () => edicion.value.localidadId,
    (localidadId) => {
      const lote = loteElegido();
      if (lote && lote.localidadId !== localidadId) edicion.value.loteId = null;
    },
  );
}

/** Lo que falta para abrir: datos del formulario y permisos para encontrar los animales. */
function usarLoQueFalta(edicion: Ref<EdicionDeManga>) {
  const sesion = usarSesion();
  return computed(
    () =>
      queFaltaParaAbrirManga(edicion.value) ||
      queFaltaParaBuscarAnimales(
        { animales: sesion.puede('ganaderia.animales.ver'), lotes: sesion.puede('ganaderia.lotes.ver') },
        edicion.value.loteId,
      ),
  );
}

/** El paso de preparar la manga: elegir finca, lote (opcional), fecha y responsable, y abrir la jornada. */
export function usarPreparacionDeManga(alAbrir: (jornada: Jornada) => void, actividad: ActividadDeJornada = 'pesaje') {
  const sesion = usarSesion();
  const catalogos = usarCatalogos(['ganaderia.jornadas.crear']);
  const lotes = usarLotesAbiertos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref(edicionDeMangaNueva(sesion.usuario?.nombre ?? ''));
  usarElecciones(edicion, catalogos.fincas, lotes);

  async function abrir(): Promise<void> {
    const datos = datosDeJornadaDePesaje(edicion.value, actividad);
    if (!datos) return;
    const abiertas: Jornada[] = [];
    if (await enviar(async () => abiertas.push(await apiJornadas.abrir(datos)))) alAbrir(abiertas[0] as Jornada);
  }

  return {
    edicion,
    enviando,
    errores,
    abrir,
    fincas: catalogos.fincas,
    puedeAbrir: computed(() => sesion.puede('ganaderia.jornadas.crear')),
    puedeElegirLote: computed(() => sesion.puede('ganaderia.lotes.ver')),
    opcionesDeLotes: computed(() => opcionesDeLotesDeManga(lotesDeLaFinca(lotes.value, edicion.value.localidadId))),
    falta: usarLoQueFalta(edicion),
  };
}
