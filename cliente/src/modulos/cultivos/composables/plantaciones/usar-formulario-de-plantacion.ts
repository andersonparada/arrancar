import { computed, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPlantaciones, type Plantacion } from '../../servicios/plantaciones.api';
import { opcionesDeLocalidades, opcionesDeVariedades } from '../siembra/opciones-de-siembra';
import { usarReferenciasDeSiembra } from '../siembra/usar-referencias-de-siembra';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import {
  cambioDePlantacion,
  cultivosParaPlantacion,
  datosDePlantacion,
  edicionDePlantacion,
  edicionNuevaDePlantacion,
  opcionesDeCultivos,
  type EdicionDePlantacion,
} from './edicion-de-plantacion';

const texto = (valor: unknown): string | null => (typeof valor === 'string' && valor ? valor : null);

/** Cuando cambia la localidad o el cultivo, lo que dependía de ellos ya no vale: se quita para que se vuelva a elegir. */
function limpiarLoDependiente(edicion: Ref<EdicionDePlantacion>): void {
  watch(
    () => edicion.value.cultivoId,
    (_nuevo, anterior) => {
      if (anterior) edicion.value.variedadId = null;
    },
  );
  watch(
    () => edicion.value.localidadId,
    (_nueva, anterior) => {
      if (anterior) edicion.value.parcelas.forEach((renglon) => (renglon.parcelaId = null));
    },
  );
}

/** Guarda lo escrito: crea o actualiza según haya o no id, avisa y reparte los errores del servidor por campo. */
function usarGuardadoDePlantacion(plantacionId: string | null, edicion: Ref<EdicionDePlantacion>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  /** @returns La plantación guardada, o `null` si el servidor no la aceptó. */
  async function guardar(): Promise<Plantacion | null> {
    let guardada: Plantacion | null = null;
    const aceptada = await enviar(async () => {
      guardada = plantacionId
        ? await apiPlantaciones.actualizar(plantacionId, cambioDePlantacion(edicion.value))
        : await apiPlantaciones.crear(datosDePlantacion(edicion.value));
    });
    if (aceptada) {
      avisos.exito(plantacionId ? 'Plantación actualizada.' : 'Plantación registrada. Se abrió su ciclo de formación.');
    }
    return guardada;
  }

  return { enviando, errores, guardar };
}

/** Lo que se ofrece en los selectores y los nombres que se ven cuando el registro ya existe (campos fijos). */
function usarOpciones(edicion: Ref<EdicionDePlantacion>) {
  const eleccion = computed(() => ({ localidadId: edicion.value.localidadId, cultivoId: edicion.value.cultivoId }));
  const referencias = usarReferenciasDeSiembra(eleccion);
  limpiarLoDependiente(edicion);
  const opciones = computed(() => ({
    localidades: opcionesDeLocalidades(referencias.localidades.value),
    cultivos: opcionesDeCultivos(cultivosParaPlantacion(referencias.cultivos.value)),
    variedades: opcionesDeVariedades(referencias.variedades.value, edicion.value.variedadId),
  }));
  const nombres = computed(() => ({
    localidad: referencias.localidades.value.find(({ id }) => id === edicion.value.localidadId)?.nombre ?? '',
    cultivo: referencias.cultivos.value.find(({ id }) => id === edicion.value.cultivoId)?.nombre ?? '',
  }));
  return { opciones, nombres, parcelas: referencias.parcelas };
}

/** Registrar una plantación o editar lo descriptivo en página completa; sin id es nueva. */
export function usarFormularioDePlantacion(plantacionId: string | null) {
  const { query } = useRoute();
  const { ajustes } = usarAjustesDeSuperficie();
  const inicial = edicionNuevaDePlantacion(ajustes.value, texto(query.localidad));
  const { datos: edicion, cargando } = usarCarga<EdicionDePlantacion>(
    async () =>
      plantacionId ? edicionDePlantacion(await apiPlantaciones.obtener(plantacionId), ajustes.value) : inicial,
    inicial,
    'No se pudo cargar la plantación.',
  );
  return {
    edicion,
    cargando,
    ajustes,
    ...usarGuardadoDePlantacion(plantacionId, edicion),
    ...usarOpciones(edicion),
  };
}
