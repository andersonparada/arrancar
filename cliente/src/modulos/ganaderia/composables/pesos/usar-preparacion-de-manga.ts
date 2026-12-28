import { usarEspeciesHabilitadas } from '../usar-especies-habilitadas';
import { computed, onMounted, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiJornadas, type ActividadDeJornada, type Jornada } from '../../servicios/jornadas.api';
import { apiLotes, type Lote } from '../../servicios/lotes.api';
import { esPorCabezas } from '../cabezas/lotes-por-cabezas';
import { usarCatalogos } from '../catalogos/usar-catalogos';
import { actividadesDisponibles, type DefinicionDeActividad } from '../reproduccion/actividades-de-manga';
import {
  datosDeJornada,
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
      const abiertos = await apiLotes.listar({ estado: 'abierto' });
      // Un lote por cabezas no tiene animales que pasar por la manga.
      lotes.value = abiertos.filter((lote) => !esPorCabezas(lote));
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

/** Las actividades que el usuario puede hacer; si la elegida no es una de ellas, pasa a la primera que sí. */
function usarActividades(edicion: Ref<EdicionDeManga>) {
  const sesion = usarSesion();
  const especies = usarEspeciesHabilitadas();
  const actividades = computed(() => actividadesDisponibles(sesion.puede, especies.value));
  watch(
    actividades,
    (disponibles) => {
      const primera = disponibles[0];
      if (primera && !disponibles.some((actividad) => actividad.valor === edicion.value.actividad)) {
        edicion.value.actividad = primera.valor;
      }
    },
    { immediate: true },
  );
  return actividades;
}

/** Lo que falta para abrir: datos del formulario y permisos para encontrar los animales. */
function usarLoQueFalta(edicion: Ref<EdicionDeManga>, hayActividades: () => boolean) {
  const sesion = usarSesion();
  return computed(
    () =>
      (hayActividades()
        ? ''
        : 'Su rol no puede registrar nada en la manga: pida los permisos para pesar, registrar reproducción o editar animales.') ||
      queFaltaParaAbrirManga(edicion.value) ||
      queFaltaParaBuscarAnimales(
        { animales: sesion.puede('ganaderia.animales.ver'), lotes: sesion.puede('ganaderia.lotes.ver') },
        edicion.value.loteId,
      ),
  );
}

/** Abrir la jornada con lo elegido; al abrirla avisa a la pantalla. */
function usarApertura(edicion: Ref<EdicionDeManga>, alAbrir: (jornada: Jornada) => void) {
  const { enviando, errores, enviar } = usarFormulario();

  async function abrir(): Promise<void> {
    const datos = datosDeJornada(edicion.value);
    if (!datos) return;
    const abiertas: Jornada[] = [];
    if (await enviar(async () => abiertas.push(await apiJornadas.abrir(datos)))) alAbrir(abiertas[0] as Jornada);
  }

  return { enviando, errores, abrir };
}

/**
 * El paso de preparar la manga: elegir qué se hace, finca, lote (opcional), fecha y responsable, y abrir la jornada.
 * Con `actividadFija` (la Manga de sanidad) no se elige la actividad.
 */
export function usarPreparacionDeManga(alAbrir: (jornada: Jornada) => void, actividadFija?: ActividadDeJornada) {
  const sesion = usarSesion();
  const catalogos = usarCatalogos(['ganaderia.jornadas.crear']);
  const lotes = usarLotesAbiertos();
  const edicion = ref(edicionDeMangaNueva(sesion.usuario?.nombre ?? '', undefined, actividadFija));
  usarElecciones(edicion, catalogos.fincas, lotes);
  const actividades = actividadFija ? computed<DefinicionDeActividad[]>(() => []) : usarActividades(edicion);

  return {
    edicion,
    ...usarApertura(edicion, alAbrir),
    fincas: catalogos.fincas,
    actividades,
    puedeAbrir: computed(() => sesion.puede('ganaderia.jornadas.crear')),
    puedeElegirLote: computed(() => sesion.puede('ganaderia.lotes.ver')),
    opcionesDeLotes: computed(() => opcionesDeLotesDeManga(lotesDeLaFinca(lotes.value, edicion.value.localidadId))),
    falta: usarLoQueFalta(edicion, () => Boolean(actividadFija) || actividades.value.length > 0),
  };
}
